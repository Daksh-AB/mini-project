import csv
import io

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response

from api.schemas import AssignmentCreate, ReallocationApproval
from api.security import require_manager, require_user
from api.serializers import records
from database import get_connection
from modules.allocation import assign_task, get_recommendations
from modules.prediction_history import get_prediction_records
from modules.reallocation import (
    approve_reallocation,
    get_affected_assignments,
    get_replacement_recommendations,
)
from modules.reports import PERIODS, build_report


router = APIRouter(tags=["operations"])


@router.get("/allocation/recommendations/{task_id}")
def recommendations(task_id: int, current_user: dict = Depends(require_user)) -> list[dict]:
    del current_user
    return get_recommendations(task_id)


@router.post("/allocation/assign")
def assign(payload: AssignmentCreate, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    success, message = assign_task(payload.task_id, payload.employee_id)
    if not success:
        raise HTTPException(status_code=400, detail=message)
    return {"success": True, "message": message}


@router.get("/reallocation/affected")
def affected_assignments(current_user: dict = Depends(require_manager)) -> list[dict]:
    del current_user
    return records(get_affected_assignments())


@router.get("/reallocation/recommendations/{task_id}/{old_employee_id}")
def replacement_recommendations(
    task_id: int,
    old_employee_id: int,
    current_user: dict = Depends(require_manager),
) -> list[dict]:
    del current_user
    return records(get_replacement_recommendations(task_id, old_employee_id))


@router.post("/reallocation/approve")
def approve(payload: ReallocationApproval, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    success, message = approve_reallocation(
        payload.task_id,
        payload.old_employee_id,
        payload.new_employee_id,
        payload.reason,
    )
    if not success:
        raise HTTPException(status_code=400, detail=message)
    return {"success": True, "message": message}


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


@router.get("/reports/{period}/csv", response_class=Response)
def report_csv(period: str, current_user: dict = Depends(require_user)) -> Response:
    del current_user
    normalized = period.title()
    if normalized not in PERIODS:
        raise HTTPException(status_code=422, detail=f"Period must be one of: {', '.join(PERIODS)}")
    connection = get_connection()
    try:
        report_data = build_report(connection, normalized)
    finally:
        connection.close()

    rows = []
    for section in ("summary", "assignments", "reallocations", "disturbances", "predictions"):
        values = report_data[section]
        values = [values] if isinstance(values, dict) else values
        rows.extend({"section": section, **{key: _csv_value(value) for key, value in row.items()}} for row in values)
    fieldnames = sorted({key for row in rows for key in row})
    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=fieldnames, extrasaction="ignore")
    writer.writeheader()
    writer.writerows(rows)
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{normalized.lower()}-report.csv"'},
    )


def _csv_value(value):
    return value.isoformat() if hasattr(value, "isoformat") else value


@router.get("/predictions/history")
def prediction_history(current_user: dict = Depends(require_user)) -> list[dict]:
    del current_user
    return records(get_prediction_records())
