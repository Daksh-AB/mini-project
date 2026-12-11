"""Wipe application data while keeping the schema and manager login intact."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT_ROOT))

from database import get_connection  # noqa: E402


OPERATIONAL_TABLES = (
    "task_dependencies",
    "skill_levels",
    "assignments",
    "reallocation_history",
    "disturbances",
    "prediction_history",
    "audit_log",
    "tasks",
    "employees",
)


def reset_operational_data(include_users: bool = False) -> dict[str, int]:
    """Delete operational rows, preserving tables and the manager account."""
    connection = get_connection()
    deleted: dict[str, int] = {}
    try:
        # Delete children before parents so this works with foreign keys on.
        for table in OPERATIONAL_TABLES:
            try:
                cursor = connection.execute(f"DELETE FROM {table}")
                deleted[table] = max(cursor.rowcount, 0)
            except Exception:
                # Optional tables may not exist in an older local database.
                deleted[table] = 0

        if include_users:
            cursor = connection.execute("DELETE FROM users")
            deleted["users"] = max(cursor.rowcount, 0)
        else:
            cursor = connection.execute("DELETE FROM users WHERE role <> ?", ("manager",))
            deleted["users_except_manager"] = max(cursor.rowcount, 0)

        connection.commit()
        return deleted
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--yes", action="store_true", help="confirm the destructive wipe")
    parser.add_argument("--include-users", action="store_true", help="also delete the manager login")
    args = parser.parse_args()
    if not args.yes:
        raise SystemExit("Refusing to wipe data without --yes.")
    print(reset_operational_data(include_users=args.include_users))
