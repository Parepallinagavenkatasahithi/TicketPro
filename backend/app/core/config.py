import logging
import os
import secrets
from typing import List, Optional
from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

logger = logging.getLogger(__name__)

_INSECURE_SECRET_MARKERS = (
    "change-this",
    "super-secret",
    "placeholder",
    "replace-with",
    "example",
    "changeme",
    "default",
)

_DEV_EPHEMERAL_SECRET = secrets.token_urlsafe(48)


class Settings(BaseSettings):
    APP_NAME: str = "TicketPro"
    APP_ENV: str = "development"
    DEBUG: bool = True
    API_V1_STR: str = "/api/v1"
    SECRET_KEY: Optional[str] = Field(default=None)
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 1 day
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # CORS
    ALLOWED_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8000",
    ]

    # Database
    DATABASE_URL: str = (
        f"sqlite:///{os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'ticketpro.db')}"
    )

    # Storage
    UPLOAD_DIR: str = "storage/uploads"
    MAX_FILE_SIZE_MB: int = 10
    ALLOWED_EXTENSIONS: set = {
        "png", "jpg", "jpeg", "gif", "pdf", "doc", "docx",
        "xls", "xlsx", "txt", "zip", "tar", "gz", "log", "csv"
    }

    # Security & Rate Limiting
    RATE_LIMIT_PER_MINUTE: int = 120
    TRUSTED_HOSTS: List[str] = ["localhost", "127.0.0.1", "testserver", "*.ticketpro.internal"]
    TRUSTED_PROXIES: List[str] = ["127.0.0.1", "::1"]

    # Email
    EMAIL_PROVIDER: str = "mock"
    SMTP_HOST: str = "localhost"
    SMTP_PORT: int = 1025
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    EMAILS_FROM_EMAIL: str = "support@ticketpro.internal"
    EMAILS_FROM_NAME: str = "TicketPro Operations"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"
    )

    @property
    def is_production_like(self) -> bool:
        return self.APP_ENV.lower() in {"production", "prod", "staging"}

    @model_validator(mode="after")
    def validate_security_settings(self) -> "Settings":
        env_lower = self.APP_ENV.lower()
        secret = (self.SECRET_KEY or "").strip()

        if self.is_production_like:
            if not secret or len(secret) < 32:
                raise ValueError(
                    "SECRET_KEY environment variable must be set and at least 32 characters long in production/staging."
                )
            lowered = secret.lower()
            if any(marker in lowered for marker in _INSECURE_SECRET_MARKERS):
                raise ValueError(
                    "SECRET_KEY appears to use an insecure placeholder value. Generate a cryptographically random key."
                )
            if self.DEBUG:
                raise ValueError("DEBUG must be False in production/staging environments.")
            if "*" in self.ALLOWED_ORIGINS:
                raise ValueError("Wildcard '*' in ALLOWED_ORIGINS is not permitted in production/staging.")
            if self.DATABASE_URL.startswith("sqlite"):
                raise ValueError("SQLite DATABASE_URL is not permitted in production/staging; configure PostgreSQL.")
            if "ticketpro_password" in self.DATABASE_URL:
                raise ValueError("Default database password detected in DATABASE_URL for production/staging.")
        else:
            if not secret:
                self.SECRET_KEY = _DEV_EPHEMERAL_SECRET
                logger.warning(
                    "SECRET_KEY not set in environment (%s). Using an ephemeral runtime key; sessions reset on restart.",
                    env_lower,
                )
            elif len(secret) < 16:
                raise ValueError("SECRET_KEY must be at least 16 characters even in development/test.")

        return self


def validate_startup_configuration(cfg: Optional[Settings] = None) -> None:
    """Validate configuration invariants at application startup."""
    target = cfg or settings
    target.validate_security_settings()


def extract_client_ip(
    remote_addr: Optional[str],
    x_forwarded_for: Optional[str],
    trusted_proxies: Optional[List[str]] = None,
) -> Optional[str]:
    """Return forwarded client IP only when the immediate peer is a trusted proxy."""
    proxies = set(trusted_proxies if trusted_proxies is not None else settings.TRUSTED_PROXIES)
    if remote_addr and remote_addr in proxies and x_forwarded_for:
        first_hop = x_forwarded_for.split(",")[0].strip()
        if first_hop:
            return first_hop
    return remote_addr


settings = Settings()
