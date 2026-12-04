"""FastAPI boundary for the task-allocation application.

Streamlit remains the user-facing application while this API is introduced
incrementally. The API uses the same domain and database modules, so behavior
does not fork during the migration.
"""

from pathlib import Path
import os
from datetime import datetime, timedelta, timezone

from fastapi import FastAPI, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from fastapi import Depends
import jwt
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from database import get_connection, init_db
from modules.employees import get_all_employees
from modules.auth import authenticate_user, initialize_auth
from modules.health import check_health
from modules.prediction import MODEL_PATH
from modules.tasks import get_all_tasks


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=32)
    password: str = Field(min_length=1, max_length=256)


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str
    role: str
    must_change: bool


app = FastAPI(
    title="Human-Aware Task Allocation API",
    version="0.1.0",
    description="HTTP API boundary for allocation, reporting, and prediction workflows.",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("WEB_ORIGIN", "http://localhost:3000")],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)
security = HTTPBearer(auto_error=False)
TOKEN_SECRET = os.getenv(
    "TASK_APP_API_SECRET",
    "development-only-change-me-please-32",
)
TOKEN_ALGORITHM = "HS256"


def _issue_token(identity: dict) -> str:
    claims = {
        "sub": identity["username"],
        "role": identity["role"],
        "must_change": identity["must_change"],
        "exp": datetime.now(timezone.utc) + timedelta(hours=8),
    }
    return jwt.encode(claims, TOKEN_SECRET, algorithm=TOKEN_ALGORITHM)


def require_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
) -> dict:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="Bearer token required.")
    try:
        return jwt.decode(
            credentials.credentials,
            TOKEN_SECRET,
            algorithms=[TOKEN_ALGORITHM],
        )
    except jwt.PyJWTError as error:
        raise HTTPException(status_code=401, detail="Invalid or expired token.") from error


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
    return LoginResponse(
        access_token=_issue_token(identity),
        **identity,
    )


@app.get("/api/v1/db-check")
def database_check() -> dict:
    """Small deployment probe used while the database migration is staged."""
    connection = get_connection()
    try:
        connection.execute("SELECT 1").fetchone()
        return {"database": "ok"}
    finally:
        connection.close()


def _records(rows) -> list[dict]:
    return [{key: row[key] for key in row.keys()} for row in rows]


@app.get("/api/v1/employees")
def list_employees(current_user: dict = Depends(require_user)) -> list[dict]:
    del current_user
    return _records(get_all_employees())


@app.get("/api/v1/tasks")
def list_tasks(current_user: dict = Depends(require_user)) -> list[dict]:
    del current_user
    return _records(get_all_tasks())
