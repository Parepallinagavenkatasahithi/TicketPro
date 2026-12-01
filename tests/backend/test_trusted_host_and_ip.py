from fastapi import FastAPI
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.testclient import TestClient
from app.core.config import extract_client_ip


def test_extract_client_ip_only_trusts_configured_proxies():
    assert extract_client_ip("127.0.0.1", "203.0.113.9, 10.0.0.2", ["127.0.0.1"]) == "203.0.113.9"
    # Untrusted peer cannot spoof X-Forwarded-For
    assert extract_client_ip("198.51.100.77", "10.0.0.1", ["127.0.0.1"]) == "198.51.100.77"
    assert extract_client_ip("127.0.0.1", None, ["127.0.0.1"]) == "127.0.0.1"


def test_trusted_host_middleware_blocks_disallowed_host():
    prod_app = FastAPI()
    prod_app.add_middleware(TrustedHostMiddleware, allowed_hosts=["api.ticketpro.internal", "localhost"])

    @prod_app.get("/ping")
    def ping():
        return {"ok": True}

    tc = TestClient(prod_app)
    assert tc.get("/ping", headers={"Host": "api.ticketpro.internal"}).status_code == 200
    assert tc.get("/ping", headers={"Host": "evil.attacker.com"}).status_code == 400
