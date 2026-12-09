"""Run lightweight checks against a running FastAPI instance."""

import argparse
import json
import time
from urllib.error import HTTPError, URLError
from urllib.request import urlopen


def get_json(url: str, attempts: int = 1, delay_seconds: float = 5) -> dict:
    last_error = None
    for attempt in range(attempts):
        try:
            with urlopen(url, timeout=15) as response:
                if response.status != 200:
                    raise RuntimeError(f"{url} returned HTTP {response.status}")
                return json.loads(response.read().decode("utf-8"))
        except HTTPError as error:
            last_error = RuntimeError(f"{url} returned HTTP {error.code}")
        except (URLError, TimeoutError) as error:
            last_error = RuntimeError(f"Could not reach {url}: {error}")
        if attempt < attempts - 1:
            time.sleep(delay_seconds)
    raise last_error


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", default="http://127.0.0.1:8000")
    parser.add_argument("--frontend-url", help="Optional deployed frontend URL to test its /backend proxy")
    parser.add_argument("--attempts", type=int, default=12)
    parser.add_argument("--delay", type=float, default=5)
    args = parser.parse_args()
    if args.attempts < 1 or args.delay < 0:
        parser.error("--attempts must be at least 1 and --delay cannot be negative")
    base_url = args.base_url.rstrip("/")

    health = get_json(f"{base_url}/api/v1/health", args.attempts, args.delay)
    if not {"database", "model", "ready"}.issubset(health):
        raise RuntimeError("Health response is missing required fields.")
    get_json(f"{base_url}/api/v1/db-check", args.attempts, args.delay)
    openapi = get_json(f"{base_url}/openapi.json", args.attempts, args.delay)
    if "/api/v1/auth/login" not in openapi.get("paths", {}):
        raise RuntimeError("OpenAPI schema is missing the login route.")
    if args.frontend_url:
        frontend_url = args.frontend_url.rstrip("/")
        get_json(f"{frontend_url}/backend/api/v1/health", args.attempts, args.delay)
        print("Frontend proxy: reachable")

    print("API smoke test passed")
    print(f"Health: {health}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
