import unittest

from fastapi import BackgroundTasks, HTTPException

from api.routers.operations import (
    create_disturbance,
    create_prediction,
    create_user,
    delete_user,
    get_audit,
    list_disturbances,
    list_users,
)
from api.schemas import DisturbanceCreate, PredictionCreate, UserCreate
from database import get_connection, init_db
from modules.auth import initialize_auth


class ExtendedApiTests(unittest.TestCase):
    def setUp(self):
        init_db()
        initialize_auth()
        self.manager = {"sub": "manager", "username": "manager", "role": "manager"}

    def test_disturbances_list_and_validation(self):
        rows = list_disturbances(current_user=self.manager)
        self.assertIsInstance(rows, list)

        with self.assertRaises(HTTPException) as err:
            create_disturbance(
                DisturbanceCreate(disturbance_type="task_delay", description="Missing task_id"),
                background_tasks=BackgroundTasks(),
                current_user=self.manager,
            )
        self.assertEqual(err.exception.status_code, 422)

    def test_users_and_audit(self):
        users = list_users(current_user=self.manager)
        self.assertIsInstance(users, list)

        audit = get_audit(current_user=self.manager)
        self.assertIn("assignments", audit)
        self.assertIn("reallocations", audit)

    def test_user_create_and_delete(self):
        username = "test_api_user_temp"
        conn = get_connection()
        try:
            conn.cursor().execute("DELETE FROM users WHERE username = ?", (username,))
            conn.commit()
        finally:
            conn.close()

        created = create_user(
            UserCreate(username=username, password="Secret123!", role="viewer"),
            current_user=self.manager,
        )
        self.assertTrue(created["success"])

        deleted = delete_user(username, current_user=self.manager)
        self.assertTrue(deleted["success"])

    def test_prediction_not_found(self):
        with self.assertRaises(HTTPException) as err:
            create_prediction(
                PredictionCreate(task_id=999999, employee_id=999999, save=False),
                current_user=self.manager,
            )
        self.assertEqual(err.exception.status_code, 404)
