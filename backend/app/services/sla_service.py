from typing import List
from sqlalchemy.orm import Session
from app.models.sla import SLAPolicy, SLABreach
from app.models.ticket import Ticket, TicketStatus
from app.schemas.sla import SLAPolicyCreate, SLAPolicyUpdate
from app.domain.sla_calculator import check_sla_status
from app.core.exceptions import NotFoundError, ValidationError


class SLAService:
    def __init__(self, db: Session):
        self.db = db

    def get_policies(self) -> List[SLAPolicy]:
        return self.db.query(SLAPolicy).filter(SLAPolicy.is_active.is_(True)).all()

    def get_policy_by_id(self, policy_id: int) -> SLAPolicy:
        policy = self.db.query(SLAPolicy).filter(SLAPolicy.id == policy_id).first()
        if not policy:
            raise NotFoundError("SLA Policy", str(policy_id))
        return policy

    def update_policy(self, policy_id: int, policy_in: SLAPolicyUpdate) -> SLAPolicy:
        policy = self.get_policy_by_id(policy_id)
        if policy_in.name is not None:
            policy.name = policy_in.name
        if policy_in.description is not None:
            policy.description = policy_in.description
        if policy_in.max_first_response_minutes is not None:
            if policy_in.max_first_response_minutes <= 0:
                raise ValidationError("First response threshold must be positive")
            policy.max_first_response_minutes = policy_in.max_first_response_minutes
        if policy_in.max_resolution_minutes is not None:
            if policy_in.max_resolution_minutes <= 0:
                raise ValidationError("Resolution threshold must be positive")
            policy.max_resolution_minutes = policy_in.max_resolution_minutes
        if policy.max_resolution_minutes < policy.max_first_response_minutes:
            raise ValidationError("Resolution threshold cannot be shorter than first response threshold")
        if policy_in.warning_threshold_percent is not None:
            if not (0 < policy_in.warning_threshold_percent <= 100):
                raise ValidationError("Warning threshold percent must be between 0 and 100")
            policy.warning_threshold_percent = policy_in.warning_threshold_percent
        if policy_in.is_active is not None:
            policy.is_active = policy_in.is_active
        self.db.commit()
        self.db.refresh(policy)
        return policy

    def create_policy(self, policy_in: SLAPolicyCreate) -> SLAPolicy:
        existing = self.db.query(SLAPolicy).filter(SLAPolicy.priority == policy_in.priority).first()
        if existing:
            raise ValidationError(f"SLA policy for priority '{policy_in.priority}' already exists")

        policy = SLAPolicy(
            name=policy_in.name,
            description=policy_in.description,
            priority=policy_in.priority,
            max_first_response_minutes=policy_in.max_first_response_minutes,
            max_resolution_minutes=policy_in.max_resolution_minutes,
            warning_threshold_percent=policy_in.warning_threshold_percent,
            is_default=policy_in.is_default,
            is_active=True
        )
        self.db.add(policy)
        self.db.commit()
        self.db.refresh(policy)
        return policy

    def evaluate_all_active_tickets_sla(self) -> int:
        """Scan active tickets and flag SLA breaches idempotently."""
        active_tickets = (
            self.db.query(Ticket)
            .filter(
                Ticket.status.notin_(
                    [TicketStatus.RESOLVED.value, TicketStatus.CLOSED.value, TicketStatus.CANCELLED.value]
                )
            )
            .all()
        )
        if not active_tickets:
            return 0

        active_ids = [t.id for t in active_tickets]
        existing_breaches = set(
            self.db.query(SLABreach.ticket_id, SLABreach.breach_type)
            .filter(SLABreach.ticket_id.in_(active_ids))
            .all()
        )

        breach_count = 0

        for ticket in active_tickets:
            sla_check = check_sla_status(
                ticket.created_at,
                ticket.first_response_due_at,
                ticket.first_responded_at,
                ticket.resolution_due_at,
                ticket.resolved_at,
            )

            if sla_check["first_response_breached"]:
                ticket.first_response_breached = True
                if (ticket.id, "FIRST_RESPONSE") not in existing_breaches:
                    self.db.add(
                        SLABreach(
                            ticket_id=ticket.id,
                            breach_type="FIRST_RESPONSE",
                            agent_id=ticket.assigned_agent_id,
                            expected_at=ticket.first_response_due_at,
                            actual_at=None,
                            reason="First response time limit exceeded",
                        )
                    )
                    existing_breaches.add((ticket.id, "FIRST_RESPONSE"))
                    breach_count += 1

            if sla_check["resolution_breached"]:
                ticket.resolution_breached = True
                if (ticket.id, "RESOLUTION") not in existing_breaches:
                    self.db.add(
                        SLABreach(
                            ticket_id=ticket.id,
                            breach_type="RESOLUTION",
                            agent_id=ticket.assigned_agent_id,
                            expected_at=ticket.resolution_due_at,
                            actual_at=None,
                            reason="Resolution time limit exceeded",
                        )
                    )
                    existing_breaches.add((ticket.id, "RESOLUTION"))
                    breach_count += 1

            ticket.is_overdue = sla_check["is_overdue"]

        self.db.commit()
        return breach_count
