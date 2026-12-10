"""Structured JSON logging and lightweight in-process HTTP metrics registry."""

from contextvars import ContextVar
from datetime import datetime, timezone
import json
import logging
import re
import threading
import uuid
from typing import Dict

request_id_ctx: ContextVar[str] = ContextVar("request_id", default="-")

_VALID_REQUEST_ID_RE = re.compile(r"^[A-Za-z0-9._-]{1,64}$")


def sanitize_request_id(raw_value: str | None) -> str:
    """Validate incoming request ID or return a fresh hex identifier."""
    if raw_value and _VALID_REQUEST_ID_RE.match(raw_value.strip()):
        return raw_value.strip()
    return uuid.uuid4().hex[:16]


class StructuredJSONFormatter(logging.Formatter):
    """Formats log records as single-line JSON including correlation request_id."""

    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "request_id": request_id_ctx.get(),
            "message": record.getMessage(),
        }
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        return json.dumps(payload, default=str)


def configure_logging(app_env: str = "development") -> logging.Logger:
    """Configure root logger for structured output."""
    target = logging.getLogger("ticketpro")
    target.setLevel(logging.INFO if app_env != "development" else logging.DEBUG)
    if not target.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(StructuredJSONFormatter())
        target.addHandler(handler)
    return target


class MetricsRegistry:
    """Thread-safe counter store exposed via the /metrics endpoint."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self.total_requests: int = 0
        self.total_server_errors: int = 0
        self.status_counts: Dict[str, int] = {}

    def record_request(self, status_code: int) -> None:
        with self._lock:
            self.total_requests += 1
            if status_code >= 500:
                self.total_server_errors += 1
            bucket = f"{status_code // 100}xx"
            self.status_counts[bucket] = self.status_counts.get(bucket, 0) + 1

    def render_prometheus(self, db_up: bool) -> str:
        with self._lock:
            lines = [
                "# HELP ticketpro_http_requests_total Total HTTP requests handled",
                "# TYPE ticketpro_http_requests_total counter",
                f"ticketpro_http_requests_total {self.total_requests}",
                "# HELP ticketpro_http_errors_total Total 5xx server error responses",
                "# TYPE ticketpro_http_errors_total counter",
                f"ticketpro_http_errors_total {self.total_server_errors}",
                "# HELP ticketpro_db_up Database connectivity status (1=up, 0=down)",
                "# TYPE ticketpro_db_up gauge",
                f"ticketpro_db_up {1 if db_up else 0}",
            ]
            for bucket in sorted(self.status_counts):
                lines.append(
                    f'ticketpro_http_responses_by_class_total{{class="{bucket}"}} {self.status_counts[bucket]}'
                )
        return "\n".join(lines) + "\n"


metrics_registry = MetricsRegistry()
