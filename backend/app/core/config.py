"""Application settings, read from environment variables (see .env.example)."""

import json
from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def parse_cors_origins(raw: str) -> list[str]:
    """Read allowed origins from either a JSON list or a comma-separated string.

    Both forms appear in the wild, so both are accepted::

        CORS_ORIGINS=["http://localhost:3000"]
        CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000

    A JSON-looking value that does not parse falls back to comma splitting instead
    of silently allowing nothing, which would break every browser request.
    """
    text = (raw or "").strip()
    if not text:
        return []
    if text.startswith("["):
        try:
            items = json.loads(text)
        except json.JSONDecodeError:
            items = text.strip("[]").split(",")
    else:
        items = text.split(",")
    origins: list[str] = []
    for item in items:
        origin = str(item).strip().strip("'\"").rstrip("/")
        if origin:
            origins.append(origin)
    return origins


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Yashoda SpiceChain AI"
    environment: str = "local"
    database_url: str = (
        "postgresql+psycopg://yashoda_dev:local_dev_only@localhost:5432/yashoda_masale"
    )
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    # Auth / JWT
    jwt_secret: str = "dev-secret-change-in-production-key-32"
    access_token_expire_minutes: int = 30

    # Rate limiting & Proxy
    login_rate_limit_max: int = 5
    login_rate_limit_window_seconds: int = 60
    password_reset_rate_limit_max: int = 5
    trust_proxy_headers: bool = False

    # LLM provider (Decision D-010). The API key lives only in the environment,
    # never in the repository and never in the frontend (Rule 33). Leaving the
    # provider empty or "mock" keeps the app on the deterministic mock adapter
    # so it runs offline and in CI (Rule 72).
    llm_provider: str = "mock"
    llm_api_key: str = ""
    # Only needed to override a provider's default base URL, or to point the
    # adapter at a self-hosted or proxied endpoint.
    llm_base_url: str = ""
    # Optional. Defaults to a sensible model for the chosen provider.
    llm_model: str = ""
    llm_timeout_seconds: int = 15

    # Razorpay Hosted Checkout (Rule 91 / D-009: zero card data stored).
    # Leave empty or set to "simulator" to run the offline Test Simulator fallback.
    razorpay_key_id: str = ""
    razorpay_key_secret: str = ""
    razorpay_api_base: str = "https://api.razorpay.com/v1"

    # Unserved directory outside static hosting for supplier COA uploads (Phase 4).
    coa_upload_dir: str = "uploads/coa"

    @model_validator(mode="after")
    def validate_production_secrets(self) -> "Settings":
        """Refuse in non-local environments if JWT_SECRET is empty or uses dev default."""
        if self.environment != "local":
            dev_secret = "dev-secret-change-in-production-key-32"
            if not self.jwt_secret or self.jwt_secret == dev_secret:
                raise ValueError(
                    "JWT_SECRET must be set and cannot be the default value "
                    "outside the local environment."
                )
            if len(self.jwt_secret) < 32:
                raise ValueError("JWT_SECRET must be at least 32 characters outside local.")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
