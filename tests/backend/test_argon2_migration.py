import uuid
from passlib.context import CryptContext
from app.core.security import get_password_hash, verify_password
from app.models.user import User


def test_new_passwords_use_argon2id():
    hashed = get_password_hash("StrongPass99!")
    assert hashed.startswith("$argon2id$")
    assert verify_password("StrongPass99!", hashed) is True


def test_legacy_pbkdf2_hash_upgrades_to_argon2id_on_login(client, db):
    legacy_ctx = CryptContext(schemes=["pbkdf2_sha256"])
    legacy_hash = legacy_ctx.hash("LegacyPass123!")
    assert legacy_hash.startswith("$pbkdf2-sha256$")

    email = f"legacy.{uuid.uuid4().hex[:6]}@ticketpro.internal"
    user = User(
        employee_id=f"EMP-{uuid.uuid4().hex[:6]}",
        email=email,
        hashed_password=legacy_hash,
        full_name="Legacy User",
        role_id=4,
        role_name="EMPLOYEE",
        is_active=True,
        is_verified=True,
    )
    db.add(user)
    db.commit()

    resp = client.post("/api/v1/auth/login", json={"email": email, "password": "LegacyPass123!"})
    assert resp.status_code == 200

    db.refresh(user)
    assert user.hashed_password.startswith("$argon2id$")
