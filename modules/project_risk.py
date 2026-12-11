"""Inference helpers for the separately trained project-risk classifier."""

from pathlib import Path

import joblib
import pandas as pd

MODEL_PATH = Path(__file__).resolve().parent.parent / "models" / "project_risk_model.pkl"


def predict_project_risk(inputs: dict) -> dict:
    if not MODEL_PATH.exists():
        raise FileNotFoundError("Project-risk model has not been trained yet.")
    frame = pd.DataFrame([inputs])
    model = joblib.load(MODEL_PATH)
    label = str(model.predict(frame)[0])
    probabilities = model.predict_proba(frame)[0]
    classes = [str(value) for value in model.classes_]
    confidence = float(max(probabilities))
    return {"risk_level": label, "confidence": round(confidence, 4), "probabilities": {key: round(float(value), 4) for key, value in zip(classes, probabilities)}}
