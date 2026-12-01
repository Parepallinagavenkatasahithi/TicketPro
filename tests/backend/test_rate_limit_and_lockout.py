import uuid
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from app.core.rate_limit import SlidingWindowRateLimiter, auth_rate_limiter


def test_sliding_window_rate_limiter_enforces_quota_and_retry_after():
    limiter = SlidingWindowRateLimiter(max_requests=2, window_seconds=60)
    assert limiter.check("login:127.0.0.1") == 1
    assert limiter.check("login:127.0.0.1") == 0
    with pytest.raises(HTTPException) as exc_info:
        limiter.check("login:127.0.0.1")
    assert exc_info.value.status_code == 429
    assert "Retry-After" in exc_info.value.headers


def test_account_locks_after_five_failed_logins(client: TestClient):
    auth_rate_limiter.reset()
    email = f"lockout.{uuid.uuid4().hex[:6]}@ticketpro.internal"
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "Password123!", "full_name": "Lockout Test"},
    )
    assert reg.status_code == 201

    for _ in range(5):
        resp = client.post("/api/v1/auth/login", json={"email": email, "password": "WrongPassword9!"})
        assert resp.status_code == 401

    locked_resp = client.post("/api/v1/auth/login", json={"email": email, "password": "Password123!"})
    assert locked_resp.status_code == 401
    assert "locked" in locked_resp.json()["error"]["message"].lower()


def test_auth_login_returns_429_when_rate_limit_exceeded(client: TestClient):
    original_max = auth_rate_limiter.max_requests
    auth_rate_limiter.reset()
    auth_rate_limiter.max_requests = 2
    try:
        client.post("/api/v1/auth/login", json={"email": "nobody@ticketpro.internal", "password": "Password123!"})
        client.post("/api/v1/auth/login", json={"email": "nobody@ticketpro.internal", "password": "Password123!"})
        limited = client.post("/api/v1/auth/login", json={"email": "nobody@ticketpro.internal", "password": "Password123!"})
        assert limited.status_code == 429
        assert "Retry-After" in limited.headers
    finally:
        auth_rate_limiter.max_requests = original_max
        auth_rate_limiter.reset()
