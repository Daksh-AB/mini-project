from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException

from api.schemas import OperationalDataReset
from api.security import require_manager
from database import get_connection
from modules.health import check_health
from modules.prediction import MODEL_PATH
from scripts.reset_operational_data import reset_operational_data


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


@router.post("/reset-operational-data")
def reset_operational_database(
    payload: OperationalDataReset,
    current_user: dict = Depends(require_manager),
) -> dict:
    """Clear the board without deleting the manager account or schema."""
    del current_user
    if payload.confirmation != "RESET_BOARD":
        raise HTTPException(
            status_code=400,
            detail="Type RESET_BOARD exactly to clear operational data.",
        )
    return {
        "success": True,
        "manager_preserved": True,
        "deleted": reset_operational_data(),
    }
