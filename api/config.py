"""Configuration for the HTTP API."""

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class APISettings:
    token_secret: str = os.getenv("TASK_APP_API_SECRET", "development-only-change-me-please-32")
    token_algorithm: str = "HS256"
    web_origin: str = os.getenv("WEB_ORIGIN", "http://localhost:3000")


settings = APISettings()
