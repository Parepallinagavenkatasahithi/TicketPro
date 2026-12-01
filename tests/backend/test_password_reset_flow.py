import uuid
from datetime import datetime, timedelta, timezone
from app.models.password_reset import PasswordResetToken
from app.services.auth_service import AuthService


def test_change_password_and_single_use_reset_flow(client, db):
    email = f"pwd.{uuid.uuid4().hex[:6]}@ticketpro.internal"
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "InitialPass123!", "full_name": "Reset Tester"},
    )
    assert reg.status_code == 201

    login = client.post("/api/v1/auth/login", json={"email": email, "password": "InitialPass123!"})
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    # Wrong current password rejected
    bad_chg = client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "WrongPass123!", "new_password": "UpdatedPass456!"},
        headers=headers,
    )
    assert bad_chg.status_code == 401

    # Valid change password succeeds and revokes old access token
    ok_chg = client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "InitialPass123!", "new_password": "UpdatedPass456!"},
        headers=headers,
    )
    assert ok_chg.status_code == 200
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 401

    # Request reset endpoint hides existence and does not leak raw token
    req_resp = client.post("/api/v1/auth/password-reset/request", json={"email": email})
    assert req_resp.status_code == 200
    assert "token" not in req_resp.json()

    # Single-use reset token flow
    raw_token = AuthService(db).request_password_reset(email)
    assert raw_token is not None

    confirm = client.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": raw_token, "new_password": "FinalPass789!"},
    )
    assert confirm.status_code == 200

    # Reusing same token fails
    reuse = client.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": raw_token, "new_password": "AnotherPass123!"},
    )
    assert reuse.status_code == 401

    # Expired token fails
    expired_raw = AuthService(db).request_password_reset(email, ttl_minutes=-5)
    assert expired_raw is not None
    # Force expiry timestamp in DB to be certain
    latest = db.query(PasswordResetToken).order_by(PasswordResetToken.id.desc()).first()
    latest.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
    db.commit()
    exp_resp = client.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": expired_raw, "new_password": "ExpiredPass123!"},
    )
    assert exp_resp.status_code == 401

    # Login with final password works
    final_login = client.post("/api/v1/auth/login", json={"email": email, "password": "FinalPass789!"})
    assert final_login.status_code == 200
