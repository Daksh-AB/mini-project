"""FastAPI boundary for the task-allocation application.

Streamlit remains the user-facing application while this API is introduced
incrementally. The API uses the same domain and database modules, so behavior
does not fork during the migration.
"""

from pathlib import Path

from fastapi import FastAPI, HTTPException, status
from pydantic import BaseModel, Field

from database import get_connection, init_db
from modules.auth import authenticate_user, initialize_auth
from modules.health import check_health
from modules.prediction import MODEL_PATH


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=32)
    password: str = Field(min_length=1, max_length=256)


class LoginResponse(BaseModel):
    username: str
    role: str
    must_change: bool


app = FastAPI(
    title="Human-Aware Task Allocation API",
    version="0.1.0",
    description="HTTP API boundary for allocation, reporting, and prediction workflows.",
)


@app.on_event("startup")
def startup() -> None:
    init_db()
    initialize_auth()


@app.get("/api/v1/health")
def health() -> dict:
    return check_health(Path(MODEL_PATH))


@app.post("/api/v1/auth/login", response_model=LoginResponse)
def login(payload: LoginRequest) -> LoginResponse:
    identity = authenticate_user(payload.username, payload.password)
    if identity is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password.",
        )
    return LoginResponse(**identity)


@app.get("/api/v1/db-check")
def database_check() -> dict:
    """Small deployment probe used while the database migration is staged."""
    connection = get_connection()
    try:
        connection.execute("SELECT 1").fetchone()
        return {"database": "ok"}
    finally:
        connection.close()
