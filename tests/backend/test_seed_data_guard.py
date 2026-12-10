import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base
from scripts.seed_data import (
    assert_safe_seed_environment,
    check_seed_status,
    resolve_seed_password,
    seed_database,
)


def test_seed_refuses_production_environments(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    with pytest.raises(RuntimeError, match="production"):
        assert_safe_seed_environment()

    with pytest.raises(RuntimeError, match="staging"):
        assert_safe_seed_environment("staging")

    assert assert_safe_seed_environment("development") == "development"


def test_seed_password_uses_env_or_ephemeral(monkeypatch):
    monkeypatch.delenv("SEED_DEFAULT_PASSWORD", raising=False)
    pwd1, from_env1 = resolve_seed_password()
    pwd2, from_env2 = resolve_seed_password()
    assert from_env1 is False and from_env2 is False
    assert len(pwd1) >= 16
    assert pwd1 != pwd2

    monkeypatch.setenv("SEED_DEFAULT_PASSWORD", "CustomLocalSeed!2026")
    pwd3, from_env3 = resolve_seed_password()
    assert from_env3 is True
    assert pwd3 == "CustomLocalSeed!2026"


def test_seed_check_status_and_idempotency(monkeypatch):
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setenv("SEED_DEFAULT_PASSWORD", "LocalDevOnly!2026")

    mem_engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=mem_engine)
    Session = sessionmaker(bind=mem_engine)
    session = Session()
    try:
        status_before = check_seed_status(session)
        assert status_before["seeded"] is False

        seed_database(db=session)
        status_after = check_seed_status(session)
        assert status_after["seeded"] is True
        assert status_after["users"] > 0

        # Idempotent re-run must not duplicate users
        seed_database(db=session)
        status_repeat = check_seed_status(session)
        assert status_repeat["users"] == status_after["users"]
    finally:
        session.close()
        mem_engine.dispose()
