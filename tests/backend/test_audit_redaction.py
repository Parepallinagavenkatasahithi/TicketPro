import json
from app.services.audit_service import AuditService


def test_audit_log_redacts_nested_secrets_and_tokens(db):
    service = AuditService(db)
    payload = {
        "email": "user@ticketpro.internal",
        "password": "PlaintextPassword123!",
        "nested": {
            "refresh_token": "jwt-refresh-secret",
            "api_key": "tp-live-key",
            "headers": {"Authorization": "Bearer abc.def.ghi"},
            "safe_flag": True,
        },
        "items": [{"client_secret": "s3cr3t", "name": "webhook"}],
    }
    entry = service.log_event(
        action="TEST_REDACTION",
        resource_type="USER",
        resource_id="1",
        changes_json=json.dumps(payload),
    )
    stored = json.loads(entry.changes_json)
    assert stored["email"] == "user@ticketpro.internal"
    assert stored["password"] == "[REDACTED]"
    assert stored["nested"]["refresh_token"] == "[REDACTED]"
    assert stored["nested"]["api_key"] == "[REDACTED]"
    assert stored["nested"]["headers"]["Authorization"] == "[REDACTED]"
    assert stored["nested"]["safe_flag"] is True
    assert stored["items"][0]["client_secret"] == "[REDACTED]"
    assert stored["items"][0]["name"] == "webhook"


def test_audit_log_accepts_dict_and_redacts(db):
    service = AuditService(db)
    entry = service.log_event(
        action="CONFIG_UPDATE",
        resource_type="SYSTEM",
        changes_json={"hashed_password": "hash", "setting": "enabled"},
    )
    stored = json.loads(entry.changes_json)
    assert stored["hashed_password"] == "[REDACTED]"
    assert stored["setting"] == "enabled"
