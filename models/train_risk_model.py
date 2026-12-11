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
from sklearn.preprocessing import OneHotEncoder

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_PATH = BASE_DIR / "data" / "kaggle_project_risk.csv"
MODEL_PATH = BASE_DIR / "models" / "project_risk_model.pkl"
RESULT_PATH = BASE_DIR / "models" / "project_risk_evaluation.json"

NUMERIC = [
    "Team_Size", "Estimated_Timeline_Months", "Complexity_Score",
    "External_Dependencies_Count", "Change_Request_Frequency",
    "Team_Turnover_Rate", "Previous_Delivery_Success_Rate",
    "Current_Phase_Duration_Months",
]
CATEGORICAL = ["Project_Type", "Methodology_Used", "Priority_Level", "Team_Experience_Level", "Resource_Contention_Level"]
FEATURES = NUMERIC + CATEGORICAL


def train() -> dict:
    data = pd.read_csv(DATA_PATH)
    frame = data[FEATURES + ["Risk_Level"]].copy()
    frame[NUMERIC] = frame[NUMERIC].apply(pd.to_numeric, errors="coerce")
    frame = frame.dropna(subset=FEATURES + ["Risk_Level"])
    X_train, X_test, y_train, y_test = train_test_split(
        frame[FEATURES], frame["Risk_Level"], test_size=.2, random_state=42, stratify=frame["Risk_Level"]
    )
    preprocessor = ColumnTransformer([
        ("numeric", "passthrough", NUMERIC),
        ("categorical", OneHotEncoder(handle_unknown="ignore"), CATEGORICAL),
    ])
    model = Pipeline([
        ("features", preprocessor),
        ("classifier", RandomForestClassifier(n_estimators=180, min_samples_leaf=2, class_weight="balanced", random_state=42, n_jobs=1)),
    ])
    model.fit(X_train, y_train)
    predicted = model.predict(X_test)
    metrics = {
        "source": "Kaggle: ka66ledata/project-management-risk-raw",
        "license": "Community Data License Agreement - Permissive - Version 1.0",
        "records": int(len(frame)),
        "training_records": int(len(X_train)),
        "testing_records": int(len(X_test)),
        "features": FEATURES,
        "target": "Risk_Level",
        "accuracy": float(accuracy_score(y_test, predicted)),
        "macro_f1": float(f1_score(y_test, predicted, average="macro")),
        "classes": sorted(str(value) for value in frame["Risk_Level"].unique()),
        "classification_report": classification_report(y_test, predicted, output_dict=True),
        "notice": "This is a project-level risk signal trained on public Kaggle data; it is not an employee performance score.",
    }
    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, MODEL_PATH)
    RESULT_PATH.write_text(json.dumps(metrics, indent=2, default=float) + "\n", encoding="utf-8")
    return metrics


if __name__ == "__main__":
    result = train()
    print(f"Trained project-risk model on {result['records']:,} Kaggle records; macro-F1={result['macro_f1']:.3f}")
