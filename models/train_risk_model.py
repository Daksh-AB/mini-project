"""Train the separate project-risk classifier from the Kaggle source dataset."""

import json
from pathlib import Path

import joblib
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report, f1_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import OneHotEncoder

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_PATH = BASE_DIR / "data" / "kaggle_project_risk.csv"
MODEL_PATH = BASE_DIR / "models" / "project_risk_model.pkl"
RESULT_PATH = BASE_DIR / "models" / "project_risk_evaluation.json"

EXCLUDED = {"Project_ID", "Risk_Level"}


def train() -> dict:
    data = pd.read_csv(DATA_PATH)
    features = [column for column in data.columns if column not in EXCLUDED]
    numeric = [column for column in features if pd.api.types.is_numeric_dtype(data[column])]
    categorical = [column for column in features if column not in numeric]
    frame = data[features + ["Risk_Level"]].copy()
    frame[numeric] = frame[numeric].apply(pd.to_numeric, errors="coerce")
    # The Kaggle export contains partially populated optional fields.  Dropping
    # those rows discarded roughly three quarters of the dataset and biased the
    # evaluation.  Impute feature gaps inside the training pipeline instead.
    frame = frame.dropna(subset=["Risk_Level"])
    X_train, X_test, y_train, y_test = train_test_split(
        frame[features], frame["Risk_Level"], test_size=.2, random_state=42, stratify=frame["Risk_Level"]
    )
    preprocessor = ColumnTransformer([
        ("numeric", SimpleImputer(strategy="median", add_indicator=True), numeric),
        ("categorical", Pipeline([
            ("imputer", SimpleImputer(strategy="most_frequent", add_indicator=True)),
            ("onehot", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
        ]), categorical),
    ])
    model = Pipeline([
        ("features", preprocessor),
        ("classifier", RandomForestClassifier(
            n_estimators=600,
            max_features=0.7,
            min_samples_leaf=1,
            class_weight="balanced",
            random_state=42,
            n_jobs=1,
        )),
    ])
    model.fit(X_train, y_train)
    predicted = model.predict(X_test)
    metrics = {
        "source": "Kaggle: ka66ledata/project-management-risk-raw",
        "license": "Community Data License Agreement - Permissive - Version 1.0",
        "records": int(len(frame)),
        "training_records": int(len(X_train)),
        "testing_records": int(len(X_test)),
        "features": features,
        "target": "Risk_Level",
        "accuracy": float(accuracy_score(y_test, predicted)),
        "macro_f1": float(f1_score(y_test, predicted, average="macro")),
        "classes": sorted(str(value) for value in frame["Risk_Level"].unique()),
        "classification_report": classification_report(y_test, predicted, output_dict=True),
        "notice": "This is a project-level risk signal trained on public Kaggle data; it is not an employee performance score. Missing optional Kaggle fields are imputed rather than dropping records. The holdout score is reported honestly; reaching 90% would require higher-signal labels/features, not leakage.",
    }
    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, MODEL_PATH)
    RESULT_PATH.write_text(json.dumps(metrics, indent=2, default=float) + "\n", encoding="utf-8")
    return metrics


if __name__ == "__main__":
    result = train()
    print(f"Trained project-risk model on {result['records']:,} Kaggle records; macro-F1={result['macro_f1']:.3f}")
