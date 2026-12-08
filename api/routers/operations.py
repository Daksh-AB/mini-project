from fastapi import APIRouter, Depends, HTTPException

from api.security import require_user
from api.serializers import records
from database import get_connection
from modules.allocation import get_recommendations
from modules.prediction_history import get_prediction_records
from modules.reports import PERIODS, build_report


router = APIRouter(tags=["operations"])


@router.get("/allocation/recommendations/{task_id}")
def recommendations(task_id: int, current_user: dict = Depends(require_user)) -> list[dict]:
    del current_user
    return get_recommendations(task_id)


@router.get("/reports/{period}")
def report(period: str, current_user: dict = Depends(require_user)) -> dict:
    del current_user
    normalized = period.title()
    if normalized not in PERIODS:
        raise HTTPException(status_code=422, detail=f"Period must be one of: {', '.join(PERIODS)}")
    connection = get_connection()
    try:
        return build_report(connection, normalized)
    finally:
        connection.close()


@router.get("/predictions/history")
def prediction_history(current_user: dict = Depends(require_user)) -> list[dict]:
    del current_user
    return records(get_prediction_records())
