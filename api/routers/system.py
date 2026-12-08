from pathlib import Path

from fastapi import APIRouter

from database import get_connection
from modules.health import check_health
from modules.prediction import MODEL_PATH


router = APIRouter(tags=["system"])


@router.get("/health")
def health() -> dict:
    return check_health(Path(MODEL_PATH))


@router.get("/db-check")
def database_check() -> dict:
    connection = get_connection()
    try:
        connection.execute("SELECT 1").fetchone()
        return {"database": "ok"}
    finally:
        connection.close()
