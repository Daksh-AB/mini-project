from fastapi import APIRouter, Depends, HTTPException, status

from api.schemas import TaskCreate
from api.security import require_manager, require_user
from api.serializers import records
from database import get_connection
from modules.tasks import add_task, get_all_tasks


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
        task = connection.execute("SELECT * FROM tasks ORDER BY task_id DESC LIMIT 1").fetchone()
        return records([task])[0]
    finally:
        connection.close()
