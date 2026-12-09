from fastapi import APIRouter, Depends, HTTPException, status

from api.schemas import EmployeeCreate
from api.security import require_manager, require_user
from api.serializers import records
from database import get_connection
from modules.employees import add_employee, delete_employee, get_all_employees, update_employee


router = APIRouter(prefix="/employees", tags=["employees"])


@router.get("")
def list_employees(current_user: dict = Depends(require_user)) -> list[dict]:
    del current_user
    return records(get_all_employees())


@router.post("", status_code=status.HTTP_201_CREATED)
def create_employee(payload: EmployeeCreate, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    try:
        add_employee(**payload.model_dump())
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    connection = get_connection()
    try:
        employee = connection.execute("SELECT * FROM employees ORDER BY employee_id DESC LIMIT 1").fetchone()
        return records([employee])[0]
    finally:
        connection.close()


@router.delete("/{employee_id}")
def remove_employee(employee_id: int, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    if not delete_employee(employee_id):
        raise HTTPException(status_code=409, detail="Employee could not be deleted; remove active assignments first.")
    return {"success": True, "employee_id": employee_id}


@router.put("/{employee_id}/details")
def edit_employee(employee_id: int, payload: EmployeeCreate, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    try:
        updated = update_employee(employee_id, **payload.model_dump())
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if not updated:
        raise HTTPException(status_code=404, detail="Employee not found.")
    connection = get_connection()
    try:
        employee = connection.execute("SELECT * FROM employees WHERE employee_id = ?", (employee_id,)).fetchone()
        return records([employee])[0]
    finally:
        connection.close()
