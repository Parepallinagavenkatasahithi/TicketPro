from jose import jwt
from app.core.config import settings


def test_jwt_token_type_isolation_and_refresh_flow(client):
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "employee.test@ticketpro.internal", "password": "TestPassword123!"},
    )
    assert login_resp.status_code == 200
    tokens = login_resp.json()
    access = tokens["access_token"]
    refresh = tokens["refresh_token"]

    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {refresh}"}).status_code == 401
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": access}).status_code == 401

    forged_sub = jwt.encode(
        {"sub": "not-an-int", "type": "access", "exp": 9999999999},
        settings.SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {forged_sub}"}).status_code == 401

    refreshed = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh})
    assert refreshed.status_code == 200
    assert refreshed.json()["access_token"]
    assert refreshed.json()["refresh_token"]


def test_register_enforces_password_strength(client):
    weak = client.post(
        "/api/v1/auth/register",
        json={
            "email": "weak.user@ticketpro.internal",
            "password": "onlyletters",
            "full_name": "Weak User",
        },
    )
    assert weak.status_code == 422
