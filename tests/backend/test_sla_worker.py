from datetime import datetime, timedelta, timezone
from app.models.department import Department
from app.models.sla import SLABreach, SLAPolicy
from app.models.ticket import Ticket, TicketCategory, TicketStatus
from app.models.user import Role, User
from scripts.evaluate_sla import evaluate_sla_once, main


class _NonClosingSessionProxy:
    def __init__(self, session):
        self._session = session

    def __getattr__(self, item):
        return getattr(self._session, item)

    def close(self):
        # Keep the fixture session open so assertions can inspect persisted rows.
        return None


def _seed_overdue_ticket(db):
    role = db.query(Role).filter(Role.name == "EMPLOYEE").first()
    if not role:
        role = Role(name="EMPLOYEE", description="Employee")
        db.add(role)
        db.flush()

    dept = Department(name="Worker Dept", code="WRK")
    cat = TicketCategory(name="Worker Cat", default_priority="HIGH")
    policy = SLAPolicy(
        name="Worker SLA",
        priority="HIGH",
        max_first_response_minutes=30,
        max_resolution_minutes=120,
    )
    db.add_all([dept, cat, policy])
    db.flush()

    user = User(
        employee_id="EMP-WRK-1",
        email="wrk1@ticketpro.internal",
        hashed_password="hash",
        full_name="Worker Requester",
        role_id=role.id,
        role_name="EMPLOYEE",
        department_id=dept.id,
        is_active=True,
        is_verified=True,
    )
    db.add(user)
    db.flush()

    past = datetime.now(timezone.utc) - timedelta(hours=4)
    ticket = Ticket(
        ticket_number="TKT-WRK-1001",
        title="Overdue SLA Worker Ticket",
        description="Should be detected by cron worker",
        category_id=cat.id,
        priority="HIGH",
        status=TicketStatus.OPEN.value,
        requester_id=user.id,
        department_id=dept.id,
        sla_policy_id=policy.id,
        first_response_due_at=past + timedelta(minutes=30),
        resolution_due_at=past + timedelta(hours=2),
    )
    db.add(ticket)
    db.commit()
    return ticket


def test_sla_worker_dry_run_and_commit(db):
    _seed_overdue_ticket(db)

    dry_summary = evaluate_sla_once(db, dry_run=True)
    assert dry_summary["dry_run"] is True
    assert dry_summary["detected_or_recorded"] >= 1
    assert db.query(SLABreach).count() == 0

    exit_code = main(argv=[], session_factory=lambda: _NonClosingSessionProxy(db))
    assert exit_code == 0
    assert db.query(SLABreach).count() == 2
