"""Run lightweight checks against a running FastAPI instance."""

import argparse
import json
from urllib.error import HTTPError, URLError
from urllib.request import urlopen


def get_json(url: str) -> dict:
    try:
        with urlopen(url, timeout=10) as response:
            if response.status != 200:
                raise RuntimeError(f"{url} returned HTTP {response.status}")
            return json.loads(response.read().decode("utf-8"))
    except (HTTPError, URLError, TimeoutError) as error:
        raise RuntimeError(f"Could not reach {url}: {error}") from error


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", default="http://127.0.0.1:8000")
    args = parser.parse_args()
    base_url = args.base_url.rstrip("/")

    health = get_json(f"{base_url}/api/v1/health")
    if not {"database", "model", "ready"}.issubset(health):
        raise RuntimeError("Health response is missing required fields.")
    get_json(f"{base_url}/api/v1/db-check")
    openapi = get_json(f"{base_url}/openapi.json")
    if "/api/v1/auth/login" not in openapi.get("paths", {}):
        raise RuntimeError("OpenAPI schema is missing the login route.")

    print("API smoke test passed")
    print(f"Health: {health}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
