"""Project-level persistence and team assignment operations."""

from database import get_connection


def list_projects():
    connection = get_connection()
    try:
        return connection.execute("""
            SELECT p.project_id, p.name, p.description, p.status, p.team_id,
                   p.created_at, t.name AS team_name,
                   COUNT(DISTINCT tk.task_id) AS task_count,
                   COUNT(DISTINCT CASE WHEN tk.status = 'Completed' THEN tk.task_id END) AS completed_task_count,
                   COALESCE(SUM(tk.estimated_hours), 0) AS estimated_hours
            FROM projects p
            LEFT JOIN teams t ON t.team_id = p.team_id
            LEFT JOIN tasks tk ON tk.project_id = p.project_id
            GROUP BY p.project_id, p.name, p.description, p.status, p.team_id, p.created_at, t.name
            ORDER BY p.created_at DESC, p.name
        """).fetchall()
    finally:
        connection.close()


def get_project(project_id: int):
    connection = get_connection()
    try:
        project = connection.execute("""
            SELECT p.*, t.name AS team_name, t.skills AS team_skills
            FROM projects p LEFT JOIN teams t ON t.team_id = p.team_id
            WHERE p.project_id = ?
        """, (project_id,)).fetchone()
        if not project:
            return None
        tasks = connection.execute(
            "SELECT * FROM tasks WHERE project_id = ? ORDER BY status, task_id DESC",
            (project_id,),
        ).fetchall()
        team_members = connection.execute(
            "SELECT e.* FROM employees e WHERE e.team_id = ? ORDER BY e.name",
            (project["team_id"],),
        ).fetchall() if project["team_id"] else []
        return {"project": project, "tasks": tasks, "team_members": team_members}
    finally:
        connection.close()


def create_project(name: str, description: str = "", status: str = "Planning", team_id: int | None = None):
    connection = get_connection()
    try:
        cursor = connection.cursor()
        cursor.execute(
            "INSERT INTO projects (name, description, status, team_id) VALUES (?, ?, ?, ?)",
            (name.strip(), description.strip(), status, team_id),
        )
        connection.commit()
        if getattr(connection, "is_postgres", False):
            return connection.execute("SELECT * FROM projects WHERE name = ?", (name.strip(),)).fetchone()
        return connection.execute("SELECT * FROM projects WHERE project_id = ?", (cursor.lastrowid,)).fetchone()
    finally:
        connection.close()


def update_project(project_id: int, name: str, description: str, status: str, team_id: int | None) -> bool:
    connection = get_connection()
    try:
        cursor = connection.cursor()
        cursor.execute(
            "UPDATE projects SET name = ?, description = ?, status = ?, team_id = ? WHERE project_id = ?",
            (name.strip(), description.strip(), status, team_id, project_id),
        )
        connection.commit()
        return cursor.rowcount > 0
    finally:
        connection.close()


def delete_project(project_id: int) -> bool:
    connection = get_connection()
    try:
        cursor = connection.cursor()
        cursor.execute("UPDATE tasks SET project_id = NULL WHERE project_id = ?", (project_id,))
        cursor.execute("DELETE FROM projects WHERE project_id = ?", (project_id,))
        connection.commit()
        return cursor.rowcount > 0
    finally:
        connection.close()
