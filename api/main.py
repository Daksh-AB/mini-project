"""Application entrypoint for the versioned FastAPI service."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.config import settings
from api.routers import auth, employees, operations, system, tasks
from api.routers.auth import login
from api.schemas import LoginRequest, LoginResponse
from api.security import issue_token as _issue_token
from api.security import require_manager, require_user
from database import init_db
from modules.auth import initialize_auth


app = FastAPI(
    title="Human-Aware Task Allocation API",
    version="0.1.0",
    description="HTTP API boundary for allocation, reporting, and prediction workflows.",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.web_origin],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(system.router, prefix="/api/v1")
app.include_router(auth.router, prefix="/api/v1")
app.include_router(employees.router, prefix="/api/v1")
app.include_router(tasks.router, prefix="/api/v1")
app.include_router(operations.router, prefix="/api/v1")


@app.on_event("startup")
def startup() -> None:
    init_db()
    initialize_auth()
