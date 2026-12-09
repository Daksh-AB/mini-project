import unittest
from unittest.mock import patch

from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials

from api.main import LoginRequest, _issue_token, app, login, require_manager, require_user
from api.config import settings
from database import init_db
from modules.auth import initialize_auth


class ApiTests(unittest.TestCase):
    def setUp(self):
        init_db()
        initialize_auth()

    def test_openapi_is_available(self):
        schema = app.openapi()
        self.assertEqual(schema["info"]["title"], "Human-Aware Task Allocation API")

    def test_cors_includes_local_and_deployed_frontend_origins(self):
        self.assertIn("http://localhost:3000", settings.web_origins)
        self.assertIn("https://mini-project-six-orcin.vercel.app", settings.web_origins)

    def test_invalid_login_is_rejected(self):
        with self.assertRaises(HTTPException) as error:
            login(LoginRequest(username="nobody", password="wrong-password"))
        self.assertEqual(error.exception.status_code, 401)

    def test_bearer_token_is_required_and_decoded(self):
        with self.assertRaises(HTTPException) as missing:
            require_user(None)
        self.assertEqual(missing.exception.status_code, 401)
        token = _issue_token({"username": "manager", "role": "manager", "must_change": False})
        identity = require_user(
            HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)
        )
        self.assertEqual(identity["sub"], "manager")

    def test_login_issues_bearer_token(self):
        identity = {"username": "manager", "role": "manager", "must_change": False}
        with patch("api.routers.auth.authenticate_user", return_value=identity):
            response = login(LoginRequest(username="manager", password="test-password"))
        self.assertTrue(response.access_token)
        self.assertEqual(response.token_type, "bearer")

    def test_viewer_cannot_use_manager_dependency(self):
        with self.assertRaises(Exception) as error:
            require_manager({"sub": "viewer", "role": "viewer"})
        self.assertEqual(error.exception.status_code, 403)

    def test_employee_and_task_routes_are_in_openapi(self):
        paths = app.openapi()["paths"]
        self.assertIn("/api/v1/employees", paths)
        self.assertIn("/api/v1/employees/{employee_id}", paths)
        self.assertIn("/api/v1/employees/{employee_id}/details", paths)
        self.assertIn("/api/v1/tasks", paths)
        self.assertIn("/api/v1/tasks/{task_id}", paths)
        self.assertIn("/api/v1/tasks/{task_id}/details", paths)
        self.assertIn("/api/v1/tasks/{task_id}/status", paths)
        self.assertIn("/api/v1/reports/{period}", paths)
        self.assertIn("/api/v1/reports/{period}/csv", paths)
        self.assertIn("/api/v1/allocation/recommendations/{task_id}", paths)
        self.assertIn("/api/v1/allocation/assign", paths)
        self.assertIn("/api/v1/reallocation/affected", paths)
        self.assertIn("/api/v1/reallocation/recommendations/{task_id}/{old_employee_id}", paths)
        self.assertIn("/api/v1/reallocation/approve", paths)
        self.assertIn("/api/v1/predictions/history", paths)


if __name__ == "__main__":
    unittest.main()
