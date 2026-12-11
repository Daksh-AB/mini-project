"""Database operations for team management and team analytics."""

from database import get_connection


def list_teams():
    connection = get_connection()
    try:
        return connection.execute("""
            SELECT t.team_id, t.name, t.description, t.skills, t.image_url, t.created_at,
                   COUNT(DISTINCT e.employee_id) AS employee_count,
                   COALESCE(SUM(e.current_workload), 0) AS workload_hours,
                   COALESCE(SUM(e.max_capacity), 0) AS capacity_hours,
                   COUNT(DISTINCT CASE WHEN a.status = 'Active' THEN a.task_id END) AS task_count
            FROM teams t
            LEFT JOIN employees e ON e.team_id = t.team_id
            LEFT JOIN assignments a ON a.employee_id = e.employee_id
            GROUP BY t.team_id, t.name, t.description, t.image_url, t.created_at
            ORDER BY t.name
        """).fetchall()
    finally:
        connection.close()


def get_team(team_id: int):
    connection = get_connection()
    try:
        team = connection.execute("SELECT * FROM teams WHERE team_id = ?", (team_id,)).fetchone()
        if not team:
            return None
        members = connection.execute("""
            SELECT e.*, COUNT(CASE WHEN a.status = 'Active' THEN 1 END) AS assigned_task_count
            FROM employees e LEFT JOIN assignments a ON a.employee_id = e.employee_id
            WHERE e.team_id = ? GROUP BY e.employee_id ORDER BY e.name
        """, (team_id,)).fetchall()
        tasks = connection.execute("""
            SELECT DISTINCT t.* FROM tasks t
            JOIN assignments a ON a.task_id = t.task_id
            JOIN employees e ON e.employee_id = a.employee_id
            WHERE e.team_id = ? ORDER BY t.status, t.task_id DESC
        """, (team_id,)).fetchall()
        return {"team": team, "members": members, "tasks": tasks}
    finally:
        connection.close()


def create_team(name: str, description: str = "", skills: str = ""):
    connection = get_connection()
    try:
        cursor = connection.cursor()
        cursor.execute("INSERT INTO teams (name, description, skills, image_url) VALUES (?, ?, ?, ?)", (name.strip(), description.strip(), skills.strip(), ""))
        connection.commit()
        return connection.execute("SELECT * FROM teams WHERE team_id = ?", (cursor.lastrowid,)).fetchone() if not getattr(connection, "is_postgres", False) else connection.execute("SELECT * FROM teams WHERE name = ?", (name.strip(),)).fetchone()
    finally:
        connection.close()


def update_team(team_id: int, name: str, description: str = "", skills: str = "", image_url: str = "") -> bool:
    connection = get_connection()
    try:
        cursor = connection.cursor()
        cursor.execute("UPDATE teams SET name = ?, description = ?, skills = ?, image_url = ? WHERE team_id = ?", (name.strip(), description.strip(), skills.strip(), image_url, team_id))
        connection.commit()
        return cursor.rowcount > 0
    finally:
        connection.close()


def delete_team(team_id: int) -> bool:
    connection = get_connection()
    try:
        cursor = connection.cursor()
        cursor.execute("UPDATE employees SET team_id = NULL WHERE team_id = ?", (team_id,))
        cursor.execute("DELETE FROM teams WHERE team_id = ?", (team_id,))
        connection.commit()
        return cursor.rowcount > 0
    finally:
        connection.close()


def set_member_team(team_id: int, employee_id: int | None) -> bool:
    connection = get_connection()
    try:
        cursor = connection.cursor()
        if employee_id is None:
            cursor.execute("UPDATE employees SET team_id = NULL WHERE team_id = ?", (team_id,))
        else:
            cursor.execute("UPDATE employees SET team_id = ? WHERE employee_id = ?", (team_id, employee_id))
        connection.commit()
        return cursor.rowcount > 0
    finally:
        connection.close()


def remove_member_team(team_id: int, employee_id: int) -> bool:
    connection = get_connection()
    try:
        cursor = connection.cursor()
        cursor.execute("UPDATE employees SET team_id = NULL WHERE team_id = ? AND employee_id = ?", (team_id, employee_id))
        connection.commit()
        return cursor.rowcount > 0
    finally:
        connection.close()


def set_team_image(team_id: int, image_url: str) -> bool:
    connection = get_connection()
    try:
        cursor = connection.cursor()
        cursor.execute("UPDATE teams SET image_url = ? WHERE team_id = ?", (image_url, team_id))
        connection.commit()
        return cursor.rowcount > 0
    finally:
        connection.close()
