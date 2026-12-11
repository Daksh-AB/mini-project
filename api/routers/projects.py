from fastapi import APIRouter, Depends, HTTPException, status

from api.schemas import ProjectCreate
from api.security import require_manager, require_user
from api.serializers import records
from modules.projects import create_project, delete_project, get_project, list_projects, update_project

router = APIRouter(prefix="/projects", tags=["projects"])


@router.get("")
def projects(current_user: dict = Depends(require_user)) -> list[dict]:
    del current_user
    return records(list_projects())


@router.get("/{project_id}")
def project_detail(project_id: int, current_user: dict = Depends(require_user)) -> dict:
    del current_user
    result = get_project(project_id)
    if not result:
        raise HTTPException(status_code=404, detail="Project not found")
    return {
        "project": records([result["project"]])[0],
        "tasks": records(result["tasks"]),
        "team_members": records(result["team_members"]),
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def add_project(payload: ProjectCreate, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    try:
        return records([create_project(**payload.model_dump())])[0]
    except Exception as error:
        raise HTTPException(status_code=409, detail="Project name already exists or team is invalid") from error


@router.put("/{project_id}")
def edit_project(project_id: int, payload: ProjectCreate, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    try:
        updated = update_project(project_id, **payload.model_dump())
    except Exception as error:
        raise HTTPException(status_code=409, detail="Project name already exists or team is invalid") from error
    if not updated:
        raise HTTPException(status_code=404, detail="Project not found")
    return {"success": True, "project_id": project_id}


@router.delete("/{project_id}")
def remove_project(project_id: int, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    if not delete_project(project_id):
        raise HTTPException(status_code=404, detail="Project not found")
    return {"success": True, "project_id": project_id}
