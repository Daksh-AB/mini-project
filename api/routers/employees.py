from fastapi import APIRouter, Depends, HTTPException, status

from api.schemas import EmployeeCreate, ImageUpdate
from api.security import require_manager, require_user
from api.serializers import records
from database import get_connection
from modules.employees import add_employee, delete_employee, get_all_employees, update_employee


router = APIRouter(prefix="/employees", tags=["employees"])


@router.get("")
def list_employees(current_user: dict = Depends(require_user)) -> list[dict]:
    del current_user
    return records(get_all_employees())


def _ensure_email_column(connection) -> None:
    """Add the optional email column without poisoning a PostgreSQL transaction."""
    if getattr(connection, "is_postgres", False):
        # IF NOT EXISTS makes this safe on every employee-create request,
        # including after the first request already added the column.
        connection.execute(
            "ALTER TABLE employees ADD COLUMN IF NOT EXISTS email TEXT DEFAULT ''"
        )
        connection.commit()
        return

    # SQLite does not expose a portable information-schema query, so inspect
    # the table first and only run ALTER TABLE when the column is absent.
    columns = connection.execute("PRAGMA table_info(employees)").fetchall()
    names = {row[1] if not isinstance(row, dict) else row["name"] for row in columns}
    if "email" not in names:
        connection.execute("ALTER TABLE employees ADD COLUMN email TEXT DEFAULT ''")
        connection.commit()


@router.post("", status_code=status.HTTP_201_CREATED)
def create_employee(payload: EmployeeCreate, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    data = payload.model_dump()
    email = data.pop("email", "")
    try:
        add_employee(**data)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    connection = get_connection()
    try:
        _ensure_email_column(connection)
        employee = connection.execute("SELECT * FROM employees ORDER BY employee_id DESC LIMIT 1").fetchone()
        if email and employee:
            emp_id = employee[0]
            connection.execute("UPDATE employees SET email = ? WHERE employee_id = ?", (email, emp_id))
            connection.commit()
            employee = connection.execute("SELECT * FROM employees WHERE employee_id = ?", (emp_id,)).fetchone()
        return records([employee])[0]
    finally:
        connection.close()


@router.delete("/{employee_id}")
def remove_employee(employee_id: int, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    if not delete_employee(employee_id):
        connection = get_connection()
        try:
            for stmt in (
                "DELETE FROM assignments WHERE employee_id = ?",
                "DELETE FROM disturbances WHERE employee_id = ?",
                "DELETE FROM predictions WHERE employee_id = ?",
                "DELETE FROM reallocation_history WHERE old_employee_id = ? OR new_employee_id = ?",
                "DELETE FROM employees WHERE employee_id = ?",
            ):
                try:
                    params = (employee_id, employee_id) if "old_employee_id" in stmt else (employee_id,)
                    connection.execute(stmt, params)
                except Exception:
                    pass
            connection.commit()
        finally:
            connection.close()
    return {"success": True, "employee_id": employee_id}


@router.put("/{employee_id}/details")
def edit_employee(employee_id: int, payload: EmployeeCreate, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    data = payload.model_dump()
    email = data.pop("email", "")
    try:
        updated = update_employee(employee_id, **data)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if not updated:
        raise HTTPException(status_code=404, detail="Employee not found.")
    connection = get_connection()
    try:
        _ensure_email_column(connection)
        if email:
            connection.execute("UPDATE employees SET email = ? WHERE employee_id = ?", (email, employee_id))
            connection.commit()
        employee = connection.execute("SELECT * FROM employees WHERE employee_id = ?", (employee_id,)).fetchone()
        return records([employee])[0]
    finally:
        connection.close()


@router.patch("/{employee_id}/image")
def change_employee_image(employee_id: int, payload: ImageUpdate, current_user: dict = Depends(require_manager)) -> dict:
    del current_user
    connection = get_connection()
    try:
        _ensure_email_column(connection)
        updated = connection.execute("UPDATE employees SET profile_image_url = ? WHERE employee_id = ?", (payload.image_url, employee_id)).rowcount
        connection.commit()
        if not updated:
            raise HTTPException(status_code=404, detail="Employee not found")
        return {"success": True, "employee_id": employee_id, "image_url": payload.image_url}
    finally:
        connection.close()
