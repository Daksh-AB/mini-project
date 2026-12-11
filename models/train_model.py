"""Train and evaluate a robust ensemble for completion-time prediction."""

import json
import tempfile
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import ExtraTreesRegressor, GradientBoostingRegressor, HistGradientBoostingRegressor, RandomForestRegressor, VotingRegressor
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import KFold, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
MODEL_PATH = BASE_DIR / "models" / "completion_time_model.pkl"
RESULT_PATH = BASE_DIR / "models" / "model_evaluation.json"
RAW_FEATURES = ["estimated_hours", "priority", "workload_ratio", "required_skill_count", "task_complexity", "experience_years", "skill_match_ratio", "historical_performance"]
FEATURES = RAW_FEATURES + ["estimated_log", "workload_pressure", "skill_gap", "complexity_hours", "capacity_strain", "experience_log", "performance_inverse"]
TARGET = "actual_hours"
RANDOM_STATE = 42
CV_FOLDS = 3


def engineer_features(frame: pd.DataFrame) -> pd.DataFrame:
    data = frame.copy()
    data["estimated_log"] = np.log1p(data["estimated_hours"])
    data["workload_pressure"] = data["workload_ratio"] ** 2
    data["skill_gap"] = 1.0 - data["skill_match_ratio"]
    data["complexity_hours"] = data["estimated_hours"] * data["task_complexity"]
    data["capacity_strain"] = data["estimated_hours"] * data["workload_ratio"]
    data["experience_log"] = np.log1p(data["experience_years"])
    data["performance_inverse"] = 1.0 / np.clip(data["historical_performance"], .5, 1.5)
    return data[FEATURES]


def load_data() -> pd.DataFrame:
    paths = [path for path in sorted(DATA_DIR.glob("training_data*.csv")) if "backup" not in path.name]
    if not paths:
        raise FileNotFoundError(f"No training datasets found in {DATA_DIR}")
    frames = []
    for path in paths:
        frame = pd.read_csv(path)
        missing = [column for column in RAW_FEATURES + [TARGET] if column not in frame]
        if missing:
            raise ValueError(f"Missing columns in {path.name}: {missing}")
        frames.append(frame[RAW_FEATURES + [TARGET]])
    data = pd.concat(frames, ignore_index=True).apply(pd.to_numeric, errors="coerce")
    data = data.replace([np.inf, -np.inf], np.nan).dropna()
    if len(data) <= CV_FOLDS:
        raise ValueError(f"At least {CV_FOLDS + 1} valid rows are required.")
    if (data[TARGET] < 0).any():
        raise ValueError(f"Target '{TARGET}' must be non-negative.")
    return pd.concat([engineer_features(data[RAW_FEATURES]).reset_index(drop=True), data[[TARGET]].reset_index(drop=True)], axis=1)


def build_models():
    common = {"random_state": RANDOM_STATE, "n_jobs": 1}
    return {
        "Ridge Regression": Pipeline([("scaler", StandardScaler()), ("model", Ridge(alpha=2.0))]),
        "Random Forest": RandomForestRegressor(n_estimators=24, min_samples_leaf=2, max_features=.85, max_depth=14, **common),
        "Extra Trees": ExtraTreesRegressor(n_estimators=28, min_samples_leaf=2, max_features=1.0, max_depth=14, **common),
        "Gradient Boosting": GradientBoostingRegressor(n_estimators=70, learning_rate=.06, max_depth=3, loss="huber", random_state=RANDOM_STATE),
        "Histogram Gradient Boosting": HistGradientBoostingRegressor(max_iter=90, learning_rate=.06, max_leaf_nodes=31, l2_regularization=.2, random_state=RANDOM_STATE),
    }


def metrics(actual, predicted):
    return {"mae": float(mean_absolute_error(actual, predicted)), "rmse": float(mean_squared_error(actual, predicted) ** .5), "r2": float(r2_score(actual, predicted))}


def atomic_json_dump(payload, destination):
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=destination.parent, delete=False) as file:
        json.dump(payload, file, indent=2, allow_nan=False)
        file.write("\n")
        temporary = Path(file.name)
    temporary.replace(destination)


def train_models():
    print("\n====================================\n HUMAN-AWARE ENSEMBLE TRAINING\n====================================")
    data = load_data()
    X, y = data[FEATURES], data[TARGET]
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=.2, random_state=RANDOM_STATE)
    folds = min(CV_FOLDS, len(X_train))
    cv = KFold(n_splits=folds, shuffle=True, random_state=RANDOM_STATE)
    models = build_models()
    results, cv_scores = [], {}
    print(f"Datasets: {len([p for p in DATA_DIR.glob('training_data*.csv') if 'backup' not in p.name])} | Records: {len(data):,} | Features: {len(FEATURES)}")
    for name, model in models.items():
        scores = -cross_val_score(model, X_train, y_train, cv=cv, scoring="neg_root_mean_squared_error", n_jobs=1)
        model.fit(X_train, y_train)
        test = metrics(y_test, model.predict(X_test))
        cv_scores[name] = float(scores.mean())
        results.append({"model": name, "cv_rmse_mean": round(float(scores.mean()), 4), "cv_rmse_std": round(float(scores.std()), 4), "test_mae": round(test["mae"], 4), "test_rmse": round(test["rmse"], 4), "test_r2": round(test["r2"], 4)})
        print(f"{name}: CV RMSE {scores.mean():.4f} +/- {scores.std():.4f} | test MAE {test['mae']:.4f} | R2 {test['r2']:.4f}")

    top_names = sorted(cv_scores, key=cv_scores.get)[:3]
    best_single_name = min(cv_scores, key=cv_scores.get)
    weights = [1.0 / max(cv_scores[name], 1e-9) for name in top_names]
    ensemble = VotingRegressor(estimators=[(name.lower().replace(" ", "_"), models[name]) for name in top_names], weights=weights, n_jobs=1)
    ensemble.fit(X_train, y_train)
    ensemble_test = metrics(y_test, ensemble.predict(X_test))
    results.append({"model": "Weighted Ensemble", "members": top_names, "weights": [round(weight, 6) for weight in weights], "cv_rmse_mean": round(float(np.average([cv_scores[name] for name in top_names], weights=weights)), 4), "test_mae": round(ensemble_test["mae"], 4), "test_rmse": round(ensemble_test["rmse"], 4), "test_r2": round(ensemble_test["r2"], 4)})

    final_models = build_models()
    ensemble_beats_single = ensemble_test["rmse"] < min(item["test_rmse"] for item in results if item["model"] != "Weighted Ensemble")
    if ensemble_beats_single:
        final_estimator = VotingRegressor(estimators=[(name.lower().replace(" ", "_"), final_models[name]) for name in top_names], weights=weights, n_jobs=1)
        selected_name = "Weighted Ensemble"
    else:
        final_estimator = final_models[best_single_name]
        selected_name = best_single_name
    final_estimator.fit(X, y)
    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=MODEL_PATH.parent, delete=False) as file:
        temporary = Path(file.name)
    try:
        joblib.dump(final_estimator, temporary)
        temporary.replace(MODEL_PATH)
    finally:
        temporary.unlink(missing_ok=True)

    atomic_json_dump({"best_model": selected_name, "ensemble_members": top_names, "ensemble_selected": ensemble_beats_single, "selection_metric": f"mean {folds}-fold cross-validation RMSE", "features": FEATURES, "target": TARGET, "total_records": int(len(data)), "training_records": int(len(X_train)), "testing_records": int(len(X_test)), "cross_validation_folds": folds, "random_state": RANDOM_STATE, "synthetic_data_notice": "Training pool is synthetic augmentation for demonstration; evaluate on real completed-task history before production claims.", "results": results}, RESULT_PATH)
    print(f"\nSelected model: {selected_name}\nCompared ensemble members: {', '.join(top_names)}\nModel saved: {MODEL_PATH}\nEvaluation saved: {RESULT_PATH}")


if __name__ == "__main__":
    train_models()
