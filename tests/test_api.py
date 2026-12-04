import unittest

from fastapi import HTTPException

from api.main import LoginRequest, app, login
from database import init_db
from modules.auth import initialize_auth


class ApiTests(unittest.TestCase):
    def setUp(self):
        init_db()
        initialize_auth()

    def test_openapi_is_available(self):
        schema = app.openapi()
        self.assertEqual(schema["info"]["title"], "Human-Aware Task Allocation API")

    def test_invalid_login_is_rejected(self):
        with self.assertRaises(HTTPException) as error:
            login(LoginRequest(username="nobody", password="wrong-password"))
        self.assertEqual(error.exception.status_code, 401)


if __name__ == "__main__":
    unittest.main()
