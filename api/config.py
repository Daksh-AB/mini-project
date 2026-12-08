"""Configuration for the HTTP API."""

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class APISettings:
    token_secret: str = os.getenv("TASK_APP_API_SECRET", "development-only-change-me-please-32")
    token_algorithm: str = "HS256"
    web_origin: str = os.getenv(
        "WEB_ORIGIN",
        "http://localhost:3000,https://mini-project-six-orcin.vercel.app",
    )

    @property
    def web_origins(self) -> list[str]:
        configured = [origin.strip().rstrip("/") for origin in self.web_origin.split(",") if origin.strip()]
        fallback = ["http://localhost:3000", "https://mini-project-six-orcin.vercel.app"]
        return list(dict.fromkeys(configured + fallback))


settings = APISettings()
