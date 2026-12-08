"""Bearer-token issuance and validation."""

from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from api.config import settings


security = HTTPBearer(auto_error=False)


def issue_token(identity: dict) -> str:
    claims = {
        "sub": identity["username"],
        "role": identity["role"],
        "must_change": identity["must_change"],
        "exp": datetime.now(timezone.utc) + timedelta(hours=8),
    }
    return jwt.encode(claims, settings.token_secret, algorithm=settings.token_algorithm)


def require_user(credentials: HTTPAuthorizationCredentials | None = Depends(security)) -> dict:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="Bearer token required.")
    try:
        return jwt.decode(credentials.credentials, settings.token_secret, algorithms=[settings.token_algorithm])
    except jwt.PyJWTError as error:
        raise HTTPException(status_code=401, detail="Invalid or expired token.") from error


def require_manager(current_user: dict = Depends(require_user)) -> dict:
    if current_user.get("role") != "manager":
        raise HTTPException(status_code=403, detail="Manager role required.")
    return current_user
