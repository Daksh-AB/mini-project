from fastapi import APIRouter, HTTPException, status

from api.schemas import LoginRequest, LoginResponse, SignupRequest
from api.security import issue_token
from database import get_connection
from modules.auth import authenticate_user
from modules.extras import hash_password


router = APIRouter(prefix="/auth", tags=["authentication"])


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest) -> LoginResponse:
    identity = authenticate_user(payload.username, payload.password)
    if identity is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect username or password.")
    return LoginResponse(access_token=issue_token(identity), **identity)


@router.post("/signup", response_model=LoginResponse, status_code=status.HTTP_201_CREATED)
def signup(payload: SignupRequest) -> LoginResponse:
    username = payload.username.strip()
    connection = get_connection()
    try:
        cursor = connection.cursor()
        cursor.execute("SELECT 1 FROM users WHERE lower(username) = lower(?)", (username,))
        if cursor.fetchone():
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username already exists.")
        cursor.execute(
            "INSERT INTO users (username, password_hash, role, must_change) VALUES (?, ?, 'viewer', 0)",
            (username, hash_password(payload.password)),
        )
        connection.commit()
    finally:
        connection.close()
    identity = {"username": username, "role": "viewer", "must_change": False}
    return LoginResponse(access_token=issue_token(identity), **identity)
