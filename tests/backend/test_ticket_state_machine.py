import pytest

from app.core.exceptions import InvalidStateTransitionError
from app.domain.state_machine import VALID_TRANSITIONS, validate_transition
from app.models.ticket import TicketStatus

ALL_STATUSES = [s.value for s in TicketStatus]


@pytest.mark.parametrize("from_status", ALL_STATUSES)
@pytest.mark.parametrize("to_status", ALL_STATUSES)
def test_state_machine_transition_matrix_for_non_admin(from_status: str, to_status: str):
    allowed = VALID_TRANSITIONS[TicketStatus(from_status)]
    is_valid = from_status == to_status or TicketStatus(to_status) in allowed
    if is_valid:
        validate_transition(from_status, to_status, "AGENT")
    else:
        with pytest.raises(InvalidStateTransitionError):
            validate_transition(from_status, to_status, "AGENT")


def test_admin_override_and_invalid_status_values():
    # Admins can override disallowed transitions across valid statuses
    validate_transition(TicketStatus.CANCELLED.value, TicketStatus.OPEN.value, "ADMIN")
    validate_transition(TicketStatus.NEW.value, TicketStatus.CLOSED.value, "ADMIN")

    # Unknown states are always rejected even for ADMIN
    with pytest.raises(InvalidStateTransitionError):
        validate_transition("NEW", "BOGUS_STATE", "ADMIN")
    with pytest.raises(InvalidStateTransitionError):
        validate_transition("BOGUS_STATE", "OPEN", "ADMIN")
