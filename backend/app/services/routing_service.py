from typing import Optional
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.models.department import Department
from app.models.ticket import Ticket, TicketAssignment, TicketCategory, TicketStatus
from app.models.user import User


class TicketRoutingService:
    def __init__(self, db: Session):
        self.db = db

    def route_and_assign_ticket(self, ticket: Ticket) -> Optional[User]:
        # 1. Determine Department if missing
        if not ticket.department_id:
            category = self.db.query(TicketCategory).filter(TicketCategory.id == ticket.category_id).first()
            if category and category.default_department_id:
                ticket.department_id = category.default_department_id
            else:
                it_dept = self.db.query(Department).filter(Department.code == "IT").first()
                if it_dept:
                    ticket.department_id = it_dept.id

        # 2. Find eligible active support agents (preferring department agents, with global fallback)
        base_agents = self.db.query(User).filter(
            User.is_active.is_(True),
            User.role_name.in_(["AGENT", "MANAGER", "ADMIN"]),
        )
        eligible_agents = []
        if ticket.department_id:
            eligible_agents = base_agents.filter(User.department_id == ticket.department_id).all()
        if not eligible_agents:
            eligible_agents = base_agents.all()

        if not eligible_agents:
            return None

        # 3. Single GROUP BY workload lookup with deterministic agent.id tie-breaking
        agent_ids = [a.id for a in eligible_agents]
        counts_rows = (
            self.db.query(Ticket.assigned_agent_id, func.count(Ticket.id))
            .filter(
                Ticket.assigned_agent_id.in_(agent_ids),
                Ticket.status.in_([TicketStatus.ASSIGNED.value, TicketStatus.IN_PROGRESS.value]),
            )
            .group_by(Ticket.assigned_agent_id)
            .all()
        )
        workload_by_agent = {agent_id: int(cnt) for agent_id, cnt in counts_rows}

        selected_agent = min(eligible_agents, key=lambda agent: (workload_by_agent.get(agent.id, 0), agent.id))

        ticket.assigned_agent_id = selected_agent.id
        ticket.status = TicketStatus.ASSIGNED.value

        assignment = TicketAssignment(
            ticket_id=ticket.id,
            agent_id=selected_agent.id,
            assigned_by_id=ticket.requester_id,
            reason="Automated Intelligent Routing & Workload Balancing",
        )
        self.db.add(assignment)
        self.db.commit()

        return selected_agent
