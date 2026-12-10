from app.core.exceptions import (
    ApprovalError,
    AttachmentError,
    AuthenticationError,
    ConflictError,
    InvalidStateTransitionError,
    NotFoundError,
    PermissionDeniedError,
    RateLimitError,
    SLAError,
    TicketProException,
    ValidationError,
)


def test_exception_status_codes_and_error_codes():
    cases = [
        (AuthenticationError(), 401, "AUTHENTICATION_FAILED", "Could not validate credentials"),
        (PermissionDeniedError(), 403, "PERMISSION_DENIED", "Permission denied for this operation"),
        (NotFoundError("Ticket", "TKT-1"), 404, "NOT_FOUND", "Ticket 'TKT-1' not found"),
        (NotFoundError("User"), 404, "NOT_FOUND", "User not found"),
        (ConflictError("Duplicate key"), 409, "CONFLICT", "Duplicate key"),
        (
            InvalidStateTransitionError("NEW", "CLOSED"),
            400,
            "INVALID_STATE_TRANSITION",
            "Cannot transition ticket state from 'NEW' to 'CLOSED'",
        ),
        (ValidationError("Invalid field"), 422, "VALIDATION_ERROR", "Invalid field"),
        (RateLimitError("Slow down"), 429, "RATE_LIMIT_EXCEEDED", "Slow down"),
        (AttachmentError("Bad magic"), 400, "ATTACHMENT_ERROR", "Bad magic"),
        (SLAError("Missing policy"), 400, "SLA_ERROR", "Missing policy"),
        (ApprovalError("Already decided"), 400, "APPROVAL_ERROR", "Already decided"),
    ]
    for exc, expected_status, expected_code, expected_detail in cases:
        assert isinstance(exc, TicketProException)
        assert exc.status_code == expected_status
        assert exc.code == expected_code
        assert exc.detail == expected_detail
