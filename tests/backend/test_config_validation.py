import secrets
import pytest

from app.core.config import Settings, validate_startup_configuration


def test_production_config_rejects_missing_or_insecure_secret():
    with pytest.raises(ValueError, match="SECRET_KEY"):
        Settings(
            APP_ENV="production",
            DEBUG=False,
            SECRET_KEY=None,
            DATABASE_URL="postgresql://u:strongpass123@db:5432/ticketpro",
            ALLOWED_ORIGINS=["https://ticketpro.example.com"],
        )

    with pytest.raises(ValueError, match="placeholder"):
        Settings(
            APP_ENV="production",
            DEBUG=False,
            SECRET_KEY="super-" + "secret-key-with-plenty-of-length-123456",
            DATABASE_URL="postgresql://u:strongpass123@db:5432/ticketpro",
            ALLOWED_ORIGINS=["https://ticketpro.example.com"],
        )

    with pytest.raises(ValueError, match="DEBUG"):
        Settings(
            APP_ENV="production",
            DEBUG=True,
            SECRET_KEY=secrets.token_urlsafe(48),
            DATABASE_URL="postgresql://u:strongpass123@db:5432/ticketpro",
            ALLOWED_ORIGINS=["https://ticketpro.example.com"],
        )

    with pytest.raises(ValueError, match="Wildcard"):
        Settings(
            APP_ENV="production",
            DEBUG=False,
            SECRET_KEY=secrets.token_urlsafe(48),
            DATABASE_URL="postgresql://u:strongpass123@db:5432/ticketpro",
            ALLOWED_ORIGINS=["*"],
        )

    with pytest.raises(ValueError, match="SQLite"):
        Settings(
            APP_ENV="production",
            DEBUG=False,
            SECRET_KEY=secrets.token_urlsafe(48),
            DATABASE_URL="sqlite:///./ticketpro.db",
            ALLOWED_ORIGINS=["https://ticketpro.example.com"],
        )


def test_production_config_accepts_valid_settings():
    prod_ok = Settings(
        APP_ENV="production",
        DEBUG=False,
        SECRET_KEY=secrets.token_urlsafe(48),
        DATABASE_URL="postgresql://u:strongpass123@db:5432/ticketpro",
        ALLOWED_ORIGINS=["https://ticketpro.example.com"],
    )
    assert prod_ok.is_production_like is True
    validate_startup_configuration(prod_ok)


def test_development_config_generates_ephemeral_secret_when_unset():
    dev_cfg = Settings(APP_ENV="development", DEBUG=True, SECRET_KEY=None)
    assert dev_cfg.SECRET_KEY
    assert len(dev_cfg.SECRET_KEY) >= 32
