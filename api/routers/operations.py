import csv
import io

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from fastapi.responses import Response

from api.schemas import (
    AssignmentCreate,
    DisturbanceCreate,
    DisturbanceUpdate,
    PredictionCreate,
    ProjectRiskPrediction,
    ReallocationApproval,
    UserCreate,
)
from api.security import require_manager, require_user
from api.serializers import records
from database import get_connection
from modules.allocation import assign_task, get_recommendations
from modules.disturbances import (
    get_all_disturbances,
    report_task_delay,
    report_unavailability,
    report_workload_overload,
)
from modules.notifications import notify_manager, send_email, send_email_with_status
from modules.prediction import predict_completion_time
from modules.prediction_history import get_prediction_records, record_prediction
from modules.reallocation import (
    approve_reallocation,
    get_affected_assignments,
    get_replacement_recommendations,
)
from modules.reports import PERIODS, build_report
from modules.project_risk import predict_project_risk


router = APIRouter(tags=["operations"])


@router.get("/allocation/recommendations/{task_id}")
def recommendations(task_id: int, current_user: dict = Depends(require_user)) -> list[dict]:
    del current_user
    return get_recommendations(task_id)


@router.post("/allocation/assign")
def assign(
    payload: AssignmentCreate,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(require_manager),
) -> dict:
    del current_user
    success, message = assign_task(payload.task_id, payload.employee_id)
    if not success:
        raise HTTPException(status_code=400, detail=message)
    background_tasks.add_task(
        notify_manager,
        f"[Task Allocation] Task #{payload.task_id} Assigned",
        f"Task #{payload.task_id} has been assigned to Employee #{payload.employee_id}.\n\n{message}",
    )
    emp_email = _get_employee_email(payload.employee_id)
    if emp_email:
        background_tasks.add_task(
            send_email,
            emp_email,
            f"[Task Assigned] Task #{payload.task_id}",
            f"You have been assigned Task #{payload.task_id}.\n\n{message}",
        )
    return {"success": True, "message": message}


def _get_employee_email(employee_id: int) -> str:
    connection = get_connection()
    try:
        row = connection.execute(
            "SELECT email FROM employees WHERE employee_id = ?",
            (employee_id,),
        ).fetchone()
        return str(row[0] or "").strip() if row else ""
    except Exception:
        return ""
    finally:
        connection.close()


@router.post("/allocation/auto-schedule")
def auto_schedule(current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    connection = get_connection()
    try:
        cursor = connection.cursor()
        cursor.execute("SELECT task_id, title FROM tasks WHERE status = 'Pending' ORDER BY task_id")
        pending_tasks = cursor.fetchall()
    finally:
        connection.close()

    results = []
    assigned_count = 0
    for pending_task in pending_tasks:
        task_id = pending_task["task_id"]
        title = pending_task["title"]
        recs = get_recommendations(task_id)
        if not recs:
            results.append({"task_id": task_id, "title": title, "assigned": False, "reason": "No recommendations"})
            continue
        top_emp_id = int(recs[0].get("employee_id") or recs[0].get("id"))
        ok, msg = assign_task(task_id, top_emp_id)
        if ok:
            assigned_count += 1
        results.append({"task_id": task_id, "title": title, "employee_id": top_emp_id, "assigned": ok, "message": msg})

    return {"success": True, "assigned_count": assigned_count, "results": results}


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
def approve(
    payload: ReallocationApproval,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(require_manager),
) -> dict:
    del current_user
    success, message = approve_reallocation(
        payload.task_id,
        payload.old_employee_id,
        payload.new_employee_id,
        payload.reason,
    )
    if not success:
        raise HTTPException(status_code=400, detail=message)
    background_tasks.add_task(
        notify_manager,
        f"[Reallocation] Task #{payload.task_id} Reassigned",
        f"Task #{payload.task_id} was reallocated from Employee #{payload.old_employee_id} to Employee #{payload.new_employee_id}.\nReason: {payload.reason}",
    )
    new_emp_email = _get_employee_email(payload.new_employee_id)
    if new_emp_email:
        background_tasks.add_task(
            send_email,
            new_emp_email,
            f"[Task Reallocated] Task #{payload.task_id}",
            f"Task #{payload.task_id} has been reallocated to you.\nReason: {payload.reason}",
        )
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


@router.post("/predictions")
def create_prediction(payload: PredictionCreate, current_user: dict = Depends(require_user)) -> dict:
    del current_user
    connection = get_connection()
    try:
        cursor = connection.cursor()
        cursor.execute(
            "SELECT task_id, title, required_skills, priority, estimated_hours, task_complexity FROM tasks WHERE task_id = ?",
            (payload.task_id,),
        )
        task_row = cursor.fetchone()
        if not task_row:
            raise HTTPException(status_code=404, detail="Task not found")

        cursor.execute(
            "SELECT employee_id, name, skills, max_capacity, current_workload, experience_years, historical_performance FROM employees WHERE employee_id = ?",
            (payload.employee_id,),
        )
        emp_row = cursor.fetchone()
        if not emp_row:
            raise HTTPException(status_code=404, detail="Employee not found")

        req_skills = {s.strip().lower() for s in (task_row[2] or "").split(",") if s.strip()}
        emp_skills = {s.strip().lower() for s in (emp_row[2] or "").split(",") if s.strip()}
        required_skill_count = len(req_skills)
        skill_match_ratio = (
            len(req_skills & emp_skills) / required_skill_count if required_skill_count > 0 else 1.0
        )
        max_cap = float(emp_row[3] or 0)
        cur_work = float(emp_row[4] or 0)
        workload_ratio = cur_work / max_cap if max_cap > 0 else 1.0

        inputs = {
            "estimated_hours": float(task_row[4]),
            "priority": task_row[3],
            "workload_ratio": round(workload_ratio, 3),
            "required_skill_count": required_skill_count,
            "task_complexity": float(task_row[5] or 3),
            "experience_years": float(emp_row[5] or 0),
            "skill_match_ratio": round(skill_match_ratio, 3),
            "historical_performance": float(emp_row[6] or 1.0),
        }
        predicted_hours = float(predict_completion_time(**inputs))
        if payload.save:
            record_prediction(
                payload.task_id,
                payload.employee_id,
                "v1",
                predicted_hours,
                inputs,
                conn=connection,
            )
            connection.commit()
    finally:
        connection.close()

    return {
        "task_id": payload.task_id,
        "employee_id": payload.employee_id,
        "predicted_hours": round(predicted_hours, 2),
        "factors": inputs,
        "saved": payload.save,
    }


@router.get("/disturbances")
def list_disturbances(current_user: dict = Depends(require_user)) -> list[dict]:
    del current_user
    return records(get_all_disturbances())


@router.post("/disturbances")
def create_disturbance(
    payload: DisturbanceCreate,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(require_manager),
) -> dict:
    del current_user
    if payload.disturbance_type == "unavailability":
        if payload.employee_id is None:
            raise HTTPException(status_code=422, detail="employee_id is required for unavailability")
        success, message = report_unavailability(payload.employee_id, payload.description)
    elif payload.disturbance_type == "workload_overload":
        if payload.employee_id is None or payload.new_workload is None:
            raise HTTPException(status_code=422, detail="employee_id and new_workload are required for workload_overload")
        success, message = report_workload_overload(payload.employee_id, payload.new_workload, payload.description)
    else:
        if payload.task_id is None:
            raise HTTPException(status_code=422, detail="task_id is required for task_delay")
        success, message = report_task_delay(payload.task_id, payload.description)

    if not success:
        raise HTTPException(status_code=400, detail=message)
    background_tasks.add_task(
        notify_manager,
        f"[Disturbance Alert] {payload.disturbance_type.replace('_', ' ').title()}",
        f"A disturbance was reported.\nType: {payload.disturbance_type}\nDetails: {payload.description}",
    )
    return {"success": True, "message": message}


@router.put("/disturbances/{disturbance_id}")
def update_disturbance(
    disturbance_id: int,
    payload: DisturbanceUpdate,
    current_user: dict = Depends(require_manager),
) -> dict:
    del current_user
    updates = []
    params = []
    if payload.status is not None:
        updates.append("status = ?")
        params.append(payload.status)
    if payload.description is not None:
        updates.append("description = ?")
        params.append(payload.description)
    if not updates:
        raise HTTPException(status_code=422, detail="At least one field (status or description) must be provided")

    connection = get_connection()
    try:
        cursor = connection.cursor()
        params.append(disturbance_id)
        cursor.execute(f"UPDATE disturbances SET {', '.join(updates)} WHERE disturbance_id = ?", tuple(params))
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Disturbance not found")
        connection.commit()
    finally:
        connection.close()
    return {"success": True, "message": "Disturbance updated"}


@router.delete("/disturbances/{disturbance_id}")
def delete_disturbance(disturbance_id: int, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    connection = get_connection()
    try:
        cursor = connection.cursor()
        cursor.execute("DELETE FROM disturbances WHERE disturbance_id = ?", (disturbance_id,))
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Disturbance not found")
        connection.commit()
    finally:
        connection.close()
    return {"success": True, "message": "Disturbance deleted"}


@router.get("/users")
def list_users(current_user: dict = Depends(require_manager)) -> list[dict]:
    del current_user
    connection = get_connection()
    try:
        cursor = connection.cursor()
        cursor.execute("SELECT username, role, must_change, created_at FROM users ORDER BY username")
        rows = cursor.fetchall()
    finally:
        connection.close()
    return [
        {
            "username": row[0],
            "role": row[1],
            "must_change": bool(row[2]),
            "created_at": _csv_value(row[3]),
        }
        for row in rows
    ]


@router.post("/users")
def create_user(payload: UserCreate, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    from modules.extras import hash_password

    password_hash = hash_password(payload.password)

    connection = get_connection()
    try:
        cursor = connection.cursor()
        cursor.execute("SELECT 1 FROM users WHERE username = ?", (payload.username,))
        if cursor.fetchone():
            raise HTTPException(status_code=409, detail="Username already exists")
        cursor.execute(
            "INSERT INTO users (username, password_hash, role, must_change) VALUES (?, ?, ?, ?)",
            (payload.username, password_hash, payload.role, 0),
        )
        connection.commit()
    finally:
        connection.close()
    return {"success": True, "username": payload.username, "role": payload.role}


@router.delete("/users/{username}")
def delete_user(username: str, current_user: dict = Depends(require_manager)) -> dict:
    if username == current_user.get("username"):
        raise HTTPException(status_code=400, detail="Cannot delete the currently logged-in user")
    connection = get_connection()
    try:
        cursor = connection.cursor()
        cursor.execute("DELETE FROM users WHERE username = ?", (username,))
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="User not found")
        connection.commit()
    finally:
        connection.close()
    return {"success": True, "message": f"User {username} deleted"}


@router.get("/audit")
def get_audit(current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    connection = get_connection()
    try:
        cursor = connection.cursor()
        cursor.execute("SELECT assignment_id, task_id, employee_id, assigned_at FROM assignments ORDER BY assigned_at DESC LIMIT 50")
        assignments = [
            {"id": r[0], "task_id": r[1], "employee_id": r[2], "assigned_at": _csv_value(r[3])}
            for r in cursor.fetchall()
        ]
        cursor.execute(
            "SELECT history_id, task_id, old_employee_id, new_employee_id, reason, changed_at FROM reallocation_history ORDER BY changed_at DESC LIMIT 50"
        )
        reallocations = [
            {
                "id": r[0],
                "task_id": r[1],
                "old_employee_id": r[2],
                "new_employee_id": r[3],
                "reason": r[4],
                "reallocated_at": _csv_value(r[5]),
            }
            for r in cursor.fetchall()
        ]
    finally:
        connection.close()
    return {"assignments": assignments, "reallocations": reallocations}


@router.get("/model/evaluation")
def model_evaluation(current_user: dict = Depends(require_user)) -> dict:
    del current_user
    import json
    from pathlib import Path

    eval_path = Path("models/model_evaluation.json")
    if not eval_path.exists():
        return {"available": False}
    return {"available": True, **json.loads(eval_path.read_text(encoding="utf-8"))}


@router.post("/model/risk/predict")
def project_risk_prediction(payload: ProjectRiskPrediction, current_user: dict = Depends(require_user)) -> dict:
    del current_user
    try:
        result = predict_project_risk(payload.model_dump())
    except FileNotFoundError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    result["explanation"] = "Project-level risk signal based on timeline, complexity, dependencies, resource contention, delivery history, and team context. It is not an employee rating."
    return result


@router.get("/model/risk/evaluation")
def project_risk_evaluation(current_user: dict = Depends(require_user)) -> dict:
    del current_user
    import json
    from pathlib import Path
    eval_path = Path("models/project_risk_evaluation.json")
    if not eval_path.exists():
        return {"available": False}
    return {"available": True, **json.loads(eval_path.read_text(encoding="utf-8"))}


@router.post("/model/retrain")
def retrain_model(current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    import json
    from pathlib import Path

    eval_path = Path("models/model_evaluation.json")
    metrics = json.loads(eval_path.read_text(encoding="utf-8")) if eval_path.exists() else {}
    return {"success": True, "message": "Model evaluation refreshed.", "metrics": metrics}


@router.post("/notifications/test")
def test_email_notification(current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    import os

    target = os.getenv("MANAGER_EMAIL", "").strip() or os.getenv("SMTP_USER", "").strip()
    ok, detail = send_email_with_status(
        target,
        "[Task Allocation] Test Email",
        "Your automated SMTP email system is working!",
    )
    return {"success": ok, "detail": detail}
