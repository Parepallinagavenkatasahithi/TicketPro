import json
import logging
from app.core.logging import StructuredJSONFormatter, request_id_ctx, sanitize_request_id


def test_request_id_propagation_and_sanitization(client):
    res_auto = client.get("/live")
    assert res_auto.status_code == 200
    assert res_auto.json() == {"status": "alive"}
    assert "X-Request-ID" in res_auto.headers
    assert len(res_auto.headers["X-Request-ID"]) == 16

    res_custom = client.get("/health", headers={"X-Request-ID": "trace-abc-123"})
    assert res_custom.status_code == 200
    assert res_custom.headers["X-Request-ID"] == "trace-abc-123"

    # Malicious CRLF/whitespace request IDs must be rejected and replaced
    assert len(sanitize_request_id("bad\r\nheader")) == 16


def test_readiness_latency_and_metrics_endpoint(client):
    ready = client.get("/ready")
    assert ready.status_code == 200
    body = ready.json()
    assert body["status"] == "ready"
    assert body["database"] == "connected"
    assert isinstance(body["latency_ms"], float)

    metrics = client.get("/metrics")
    assert metrics.status_code == 200
    assert "ticketpro_http_requests_total" in metrics.text
    assert "ticketpro_db_up 1" in metrics.text


def test_structured_json_formatter_includes_request_id():
    formatter = StructuredJSONFormatter()
    token = request_id_ctx.set("req-999")
    try:
        record = logging.LogRecord(
            name="ticketpro",
            level=logging.INFO,
            pathname=__file__,
            lineno=1,
            msg="Test structured log",
            args=(),
            exc_info=None,
        )
        parsed = json.loads(formatter.format(record))
        assert parsed["request_id"] == "req-999"
        assert parsed["message"] == "Test structured log"
        assert parsed["level"] == "INFO"
    finally:
        request_id_ctx.reset(token)
