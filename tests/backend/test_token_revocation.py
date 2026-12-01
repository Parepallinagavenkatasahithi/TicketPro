from fastapi.testclient import TestClient


def test_logout_revokes_access_and_refresh_tokens(client: TestClient):
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "employee.test@ticketpro.internal", "password": "TestPassword123!"},
    )
    assert login_resp.status_code == 200
    tokens = login_resp.json()
    headers = {"Authorization": f"Bearer {tokens['access_token']}"}

    assert client.get("/api/v1/auth/me", headers=headers).status_code == 200

    logout_resp = client.post(
        "/api/v1/auth/logout",
        json={"refresh_token": tokens["refresh_token"]},
        headers=headers,
    )
    assert logout_resp.status_code == 200

    assert client.get("/api/v1/auth/me", headers=headers).status_code == 401
    replay_refresh = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": tokens["refresh_token"]},
    )
    assert replay_refresh.status_code == 401


def test_refresh_rotation_revokes_previous_refresh_token(client: TestClient):
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "employee.test@ticketpro.internal", "password": "TestPassword123!"},
    )
    assert login_resp.status_code == 200
    old_refresh = login_resp.json()["refresh_token"]

    first_refresh = client.post("/api/v1/auth/refresh", json={"refresh_token": old_refresh})
    assert first_refresh.status_code == 200
    new_refresh = first_refresh.json()["refresh_token"]
    assert new_refresh != old_refresh

    reused = client.post("/api/v1/auth/refresh", json={"refresh_token": old_refresh})
    assert reused.status_code == 401
