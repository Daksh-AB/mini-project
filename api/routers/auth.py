from fastapi import APIRouter, HTTPException, status

from api.schemas import LoginRequest, LoginResponse
from api.security import issue_token
from modules.auth import authenticate_user


router = APIRouter(prefix="/auth", tags=["authentication"])


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest) -> LoginResponse:
    identity = authenticate_user(payload.username, payload.password)
    if identity is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect username or password.")
    return LoginResponse(access_token=issue_token(identity), **identity)
