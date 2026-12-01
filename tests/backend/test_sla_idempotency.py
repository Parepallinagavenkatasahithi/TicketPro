from datetime import datetime, timedelta, timezone
import uuid
from app.models.sla import SLABreach
from app.models.ticket import Ticket, TicketStatus
from app.models.user import User


def test_sla_evaluate_is_idempotent_and_escalation_caps_at_critical(client, db, admin_token_headers):
    requester = db.query(User).filter(User.role_name == "EMPLOYEE").first()
    past = datetime.now(timezone.utc) - timedelta(hours=10)
    ticket = Ticket(
        ticket_number=f"TKT-2026-{uuid.uuid4().hex[:6]}",
        title="Overdue SLA Ticket",
        description="Should only record one breach per type",
        category_id=1,
        priority="CRITICAL",
        status=TicketStatus.OPEN.value,
        requester_id=requester.id,
        department_id=1,
        first_response_due_at=past,
        resolution_due_at=past,
        created_at=past - timedelta(hours=2),
        updated_at=past,
    )
    db.add(ticket)
    db.commit()
    db.refresh(ticket)

    first_eval = client.post("/api/v1/sla/evaluate", headers=admin_token_headers)
    assert first_eval.status_code == 200
    second_eval = client.post("/api/v1/sla/evaluate", headers=admin_token_headers)
    assert second_eval.status_code == 200
    assert "0 new breaches" in second_eval.json()["message"]

    breaches = db.query(SLABreach).filter(SLABreach.ticket_id == ticket.id).all()
    assert len(breaches) == 2

    # Escalating a CRITICAL ticket keeps it capped at CRITICAL
    esc_resp = client.post(f"/api/v1/tickets/{ticket.id}/escalate", headers=admin_token_headers)
    assert esc_resp.status_code == 200
    assert esc_resp.json()["priority"] == "CRITICAL"
