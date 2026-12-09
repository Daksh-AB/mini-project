import unittest

from fastapi.testclient import TestClient

from api.main import app
from api.security import issue_token
from database import get_connection, init_db
from modules.auth import initialize_auth


class ExtendedApiTests(unittest.TestCase):
    def setUp(self):
        init_db()
        initialize_auth()
        self.client = TestClient(app)
        self.manager_headers = {
            "Authorization": f"Bearer {issue_token({'username': 'manager', 'role': 'manager', 'must_change': False})}"
        }
        self.viewer_headers = {
            "Authorization": f"Bearer {issue_token({'username': 'viewer', 'role': 'viewer', 'must_change': False})}"
        }

    def test_disturbances_list_and_validation(self):
        resp = self.client.get("/api/v1/disturbances", headers=self.viewer_headers)
        self.assertEqual(resp.status_code, 200)
        self.assertIsInstance(resp.json(), list)

        bad_resp = self.client.post(
            "/api/v1/disturbances",
            json={"disturbance_type": "task_delay", "description": "Missing task_id"},
            headers=self.manager_headers,
        )
        self.assertEqual(bad_resp.status_code, 422)

    def test_users_and_audit_require_manager(self):
        resp = self.client.get("/api/v1/users", headers=self.viewer_headers)
        self.assertEqual(resp.status_code, 403)

        audit_resp = self.client.get("/api/v1/audit", headers=self.viewer_headers)
        self.assertEqual(audit_resp.status_code, 403)

        mgr_users = self.client.get("/api/v1/users", headers=self.manager_headers)
        self.assertEqual(mgr_users.status_code, 200)
        self.assertIsInstance(mgr_users.json(), list)

        mgr_audit = self.client.get("/api/v1/audit", headers=self.manager_headers)
        self.assertEqual(mgr_audit.status_code, 200)
        self.assertIn("assignments", mgr_audit.json())
        self.assertIn("reallocations", mgr_audit.json())

    def test_user_create_and_delete(self):
        username = "test_api_user_temp"
        conn = get_connection()
        try:
            conn.cursor().execute("DELETE FROM users WHERE username = ?", (username,))
            conn.commit()
        finally:
            conn.close()

        create_resp = self.client.post(
            "/api/v1/users",
            json={"username": username, "password": "secret123", "role": "viewer"},
            headers=self.manager_headers,
        )
        self.assertEqual(create_resp.status_code, 200)
        self.assertTrue(create_resp.json()["success"])

        del_resp = self.client.delete(f"/api/v1/users/{username}", headers=self.manager_headers)
        self.assertEqual(del_resp.status_code, 200)
        self.assertTrue(del_resp.json()["success"])

    def test_prediction_not_found(self):
        resp = self.client.post(
            "/api/v1/predictions",
            json={"task_id": 999999, "employee_id": 999999, "save": False},
            headers=self.viewer_headers,
        )
        self.assertEqual(resp.status_code, 404)
