import os
import tempfile
import unittest
from unittest.mock import patch

from api.routers.employees import create_employee
from api.schemas import EmployeeCreate
from database import init_db


class EmployeeCreateApiTests(unittest.TestCase):
    def test_repeated_employee_creation_keeps_optional_email_migration_safe(self):
        with tempfile.TemporaryDirectory() as directory:
            with patch.dict(os.environ, {"TASK_APP_DATA_DIR": directory}, clear=False):
                init_db()
                first = create_employee(
                    EmployeeCreate(name="Asha", skills="python", email="asha@example.com"),
                    {"role": "manager"},
                )
                second = create_employee(
                    EmployeeCreate(name="Ben", skills="sql", email="ben@example.com"),
                    {"role": "manager"},
                )

        self.assertEqual(first["email"], "asha@example.com")
        self.assertEqual(second["email"], "ben@example.com")


if __name__ == "__main__":
    unittest.main()
