import uuid
from app.core.security import get_password_hash
from app.models.department import Department
from app.models.ticket import Ticket, TicketStatus
from app.models.user import User
from app.services.routing_service import TicketRoutingService


def test_routing_skips_inactive_agents_and_handles_empty_pool(db):
    dept = Department(name="Cloud Ops", code="CLD", description="Cloud")
    db.add(dept)
    db.flush()

    requester = db.query(User).filter(User.role_name == "EMPLOYEE").first()
    inactive_agent = User(
        employee_id=f"EMP-{uuid.uuid4().hex[:6]}",
        email=f"inactive.{uuid.uuid4().hex[:6]}@ticketpro.internal",
        hashed_password=get_password_hash("Password123!"),
        full_name="Inactive Cloud Agent",
        role_id=3,
        role_name="AGENT",
        department_id=dept.id,
        is_active=False,
    )
    db.add(inactive_agent)
    db.flush()

    ticket = Ticket(
        ticket_number=f"TKT-2026-{uuid.uuid4().hex[:6]}",
        title="Cloud VPN Down",
        description="Cannot connect",
        category_id=1,
        priority="HIGH",
        status=TicketStatus.NEW.value,
        requester_id=requester.id,
        department_id=dept.id,
    )
    db.add(ticket)
    db.flush()

    # Inactive department agent must NOT be selected; falls back to active global pool
    assigned = TicketRoutingService(db).route_and_assign_ticket(ticket)
    assert assigned is not None
    assert assigned.id != inactive_agent.id
    assert assigned.is_active is True

    # If no active support users exist, routing returns None gracefully
    db.query(User).filter(User.role_name.in_(["AGENT", "MANAGER", "ADMIN"])).update({"is_active": False})
    db.flush()
    unassigned_ticket = Ticket(
        ticket_number=f"TKT-2026-{uuid.uuid4().hex[:6]}",
        title="No Agents Available",
        description="Queue empty",
        category_id=1,
        priority="LOW",
        status=TicketStatus.NEW.value,
        requester_id=requester.id,
        department_id=dept.id,
    )
    db.add(unassigned_ticket)
    db.flush()
    assert TicketRoutingService(db).route_and_assign_ticket(unassigned_ticket) is None
    assert unassigned_ticket.status == TicketStatus.NEW.value
