from fastapi import APIRouter, Depends, HTTPException, status

from api.schemas import TaskCreate, TaskStatusUpdate
from api.security import require_manager, require_user
from api.serializers import records
from database import get_connection
from modules.tasks import add_task, delete_task, get_all_tasks, update_task, update_task_status


router = APIRouter(prefix="/tasks", tags=["tasks"])


@router.get("")
def list_tasks(current_user: dict = Depends(require_user)) -> list[dict]:
    del current_user
    return records(get_all_tasks())


@router.post("", status_code=status.HTTP_201_CREATED)
def create_task(payload: TaskCreate, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    try:
        add_task(**payload.model_dump())
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    connection = get_connection()
    try:
        task = connection.execute("SELECT tk.*, p.name AS project_name FROM tasks tk LEFT JOIN projects p ON p.project_id = tk.project_id WHERE tk.task_id = (SELECT MAX(task_id) FROM tasks)").fetchone()
        return records([task])[0]
    finally:
        connection.close()


@router.patch("/{task_id}/status")
def update_status(task_id: int, payload: TaskStatusUpdate, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    if not update_task_status(task_id, payload.status):
        raise HTTPException(status_code=400, detail="Task status could not be updated.")
    connection = get_connection()
    try:
        task = connection.execute("SELECT tk.*, p.name AS project_name FROM tasks tk LEFT JOIN projects p ON p.project_id = tk.project_id WHERE tk.task_id = ?", (task_id,)).fetchone()
        if task is None:
            raise HTTPException(status_code=404, detail="Task not found.")
        return records([task])[0]
    finally:
        connection.close()


@router.delete("/{task_id}")
def remove_task(task_id: int, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    if not delete_task(task_id):
        raise HTTPException(status_code=409, detail="Task could not be deleted; remove its assignments first.")
    return {"success": True, "task_id": task_id}


@router.put("/{task_id}/details")
def edit_task(task_id: int, payload: TaskCreate, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    try:
        updated = update_task(task_id, **payload.model_dump())
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if not updated:
        raise HTTPException(status_code=404, detail="Task not found.")
    connection = get_connection()
    try:
        task = connection.execute("SELECT tk.*, p.name AS project_name FROM tasks tk LEFT JOIN projects p ON p.project_id = tk.project_id WHERE tk.task_id = ?", (task_id,)).fetchone()
        return records([task])[0]
    finally:
        connection.close()
