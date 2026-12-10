from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.models.approval import ApprovalRequest, ApprovalStep, ApprovalStatus
from app.models.ticket import TicketStatus, TicketHistory
from app.models.user import User
from app.schemas.approval import ApprovalRequestCreate, ApprovalDecisionRequest
from app.services.notification_service import NotificationService
from app.services.ticket_service import TicketService
from app.core.exceptions import NotFoundError, ApprovalError, PermissionDeniedError


class ApprovalService:
    def __init__(self, db: Session):
        self.db = db

    def create_approval_request(self, request_in: ApprovalRequestCreate, requester: User) -> ApprovalRequest:
        ticket = TicketService(self.db).get_ticket_by_id(request_in.ticket_id, requester)
        if not request_in.approver_ids:
            raise ApprovalError("At least one approver must be specified")

        approvers = self.db.query(User).filter(User.id.in_(request_in.approver_ids), User.is_active.is_(True)).all()
        approver_map = {u.id: u for u in approvers}
        for approver_id in request_in.approver_ids:
            if approver_id not in approver_map:
                raise NotFoundError("Approver", str(approver_id))

        approval_req = ApprovalRequest(
            ticket_id=ticket.id,
            requester_id=requester.id,
            title=request_in.title,
            rationale=request_in.rationale,
            status=ApprovalStatus.PENDING.value
        )
        self.db.add(approval_req)
        self.db.flush()

        notif_service = NotificationService(self.db)
        for idx, approver_id in enumerate(request_in.approver_ids, start=1):
            step = ApprovalStep(
                approval_request_id=approval_req.id,
                step_number=idx,
                approver_id=approver_id,
                status=ApprovalStatus.PENDING.value
            )
            self.db.add(step)

            notif_service.create_notification(
                user_id=approver_id,
                title="Approval Requested",
                message=f"Approval requested for ticket {ticket.ticket_number}: {request_in.title}",
                notification_type="APPROVAL_REQUIRED",
                reference_id=ticket.ticket_number
            )

        ticket.status = TicketStatus.WAITING_FOR_APPROVAL.value
        history = TicketHistory(
            ticket_id=ticket.id,
            actor_id=requester.id,
            event_type="APPROVAL_REQUESTED",
            new_value=ApprovalStatus.PENDING.value,
            description=f"Approval requested: {request_in.title}"
        )
        self.db.add(history)
        self.db.commit()
        self.db.refresh(approval_req)
        return approval_req

    def decide_step(self, step_id: int, decision_in: ApprovalDecisionRequest, actor: User) -> ApprovalStep:
        step = self.db.query(ApprovalStep).filter(ApprovalStep.id == step_id).first()
        if not step:
            raise NotFoundError("Approval Step", str(step_id))

        if step.approver_id != actor.id and actor.role_name != "ADMIN":
            raise PermissionDeniedError("You are not designated as the approver for this step")

        approval_req = step.approval_request
        if approval_req.status != ApprovalStatus.PENDING.value:
            raise ApprovalError(
                f"Approval request has already been finalized with status '{approval_req.status}'"
            )

        if step.status != ApprovalStatus.PENDING.value:
            raise ApprovalError(f"Approval step has already been decided with status '{step.status}'")

        prior_incomplete = sorted(
            [s for s in approval_req.steps if s.step_number < step.step_number and s.status != ApprovalStatus.APPROVED.value],
            key=lambda s: s.step_number,
        )
        if prior_incomplete:
            raise ApprovalError(
                f"Step {prior_incomplete[0].step_number} must be approved before step {step.step_number}"
            )

        decision_upper = decision_in.decision.strip().upper()
        if decision_upper not in {ApprovalStatus.APPROVED.value, ApprovalStatus.REJECTED.value}:
            raise ApprovalError("Decision must be either 'APPROVED' or 'REJECTED'")

        now = datetime.now(timezone.utc)
        step.status = decision_upper
        step.decision_notes = decision_in.notes
        step.decided_at = now

        ticket = approval_req.ticket

        if decision_upper == ApprovalStatus.REJECTED.value:
            approval_req.status = ApprovalStatus.REJECTED.value
            ticket.status = TicketStatus.CANCELLED.value
            history_desc = f"Approval rejected by {actor.full_name}. Rationale: {decision_in.notes or 'None'}"
        else:
            all_steps = approval_req.steps
            if all(s.status == ApprovalStatus.APPROVED.value for s in all_steps):
                approval_req.status = ApprovalStatus.APPROVED.value
                ticket.status = TicketStatus.IN_PROGRESS.value
                history_desc = f"Approval fully granted. Approved by {actor.full_name}."
            else:
                history_desc = f"Approval step {step.step_number} approved by {actor.full_name}."

        history = TicketHistory(
            ticket_id=ticket.id,
            actor_id=actor.id,
            event_type="APPROVAL_DECISION",
            old_value=ApprovalStatus.PENDING.value,
            new_value=step.status,
            description=history_desc
        )
        self.db.add(history)
        self.db.commit()
        self.db.refresh(step)
        return step
