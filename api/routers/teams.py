from fastapi import APIRouter, Depends, HTTPException, status

from api.schemas import ImageUpdate, TeamCreate, TeamMemberUpdate
from api.security import require_manager, require_user
from api.serializers import records
from modules.teams import create_team, delete_team, get_team, list_teams, remove_member_team, set_member_team, set_team_image, update_team

router = APIRouter(prefix="/teams", tags=["teams"])


@router.get("")
def teams(current_user: dict = Depends(require_user)) -> list[dict]:
    del current_user
    return records(list_teams())


@router.get("/{team_id}")
def team_detail(team_id: int, current_user: dict = Depends(require_user)) -> dict:
    del current_user
    result = get_team(team_id)
    if not result:
        raise HTTPException(status_code=404, detail="Team not found")
    return {"team": records([result["team"]])[0], "members": records(result["members"]), "tasks": records(result["tasks"])}


@router.post("", status_code=status.HTTP_201_CREATED)
def add_team(payload: TeamCreate, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    try:
        return records([create_team(payload.name, payload.description, payload.skills)])[0]
    except Exception as error:
        raise HTTPException(status_code=409, detail="Team name already exists") from error


@router.put("/{team_id}")
def edit_team(team_id: int, payload: TeamCreate, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    try:
        current = get_team(team_id)
        updated = update_team(team_id, payload.name, payload.description, payload.skills, payload.image_url or str(current["team"]["image_url"] or "")) if current else False
    except Exception as error:
        raise HTTPException(status_code=409, detail="Team name already exists") from error
    if not updated:
        raise HTTPException(status_code=404, detail="Team not found")
    return {"success": True, "team_id": team_id}


@router.delete("/{team_id}")
def remove_team(team_id: int, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    if not delete_team(team_id):
        raise HTTPException(status_code=404, detail="Team not found")
    return {"success": True, "team_id": team_id}


@router.post("/{team_id}/members")
def add_member(team_id: int, payload: TeamMemberUpdate, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    if not get_team(team_id):
        raise HTTPException(status_code=404, detail="Team not found")
    if not set_member_team(team_id, payload.employee_id):
        raise HTTPException(status_code=404, detail="Employee not found")
    return {"success": True, "team_id": team_id, "employee_id": payload.employee_id}


@router.delete("/{team_id}/members/{employee_id}")
def remove_member(team_id: int, employee_id: int, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    if not remove_member_team(team_id, employee_id):
        raise HTTPException(status_code=404, detail="Team member not found")
    return {"success": True, "employee_id": employee_id}


@router.patch("/{team_id}/image")
def change_team_image(team_id: int, payload: ImageUpdate, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    if not set_team_image(team_id, payload.image_url):
        raise HTTPException(status_code=404, detail="Team not found")
    return {"success": True, "team_id": team_id, "image_url": payload.image_url}
