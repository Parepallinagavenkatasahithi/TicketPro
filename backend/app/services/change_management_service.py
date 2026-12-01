from datetime import datetime, timezone
from typing import List
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.core.exceptions import NotFoundError, ValidationError
from app.models.change_request import ChangeRequest
from app.models.user import User
from app.schemas.change_request import ChangeRequestCreate, ChangeRequestStatusUpdate

VALID_CHANGE_STATUSES = {
    "PENDING_APPROVAL",
    "APPROVED",
    "REJECTED",
    "SCHEDULED",
    "IMPLEMENTED",
    "ROLLED_BACK",
}


def calculate_cab_risk_score(category: str, risk_level: str) -> int:
    cat_weights = {"STANDARD": 1, "NORMAL": 2, "INFRASTRUCTURE": 3, "EMERGENCY": 4}
    risk_weights = {"LOW": 1, "MEDIUM": 2, "HIGH": 3, "CRITICAL": 4}
    return cat_weights.get(category.upper(), 2) * risk_weights.get(risk_level.upper(), 2)


class ChangeManagementService:
    def __init__(self, db: Session):
        self.db = db

    def _next_change_number(self) -> str:
        year = datetime.now(timezone.utc).year
        max_id = self.db.query(func.max(ChangeRequest.id)).scalar() or 0
        candidate = 1000 + max_id + 1
        while self.db.query(ChangeRequest.id).filter(ChangeRequest.change_number == f"CHG-{year}-{candidate}").first():
            candidate += 1
        return f"CHG-{year}-{candidate}"

    def create_change_request(self, chg_in: ChangeRequestCreate, requester: User) -> ChangeRequest:
        chg_num = self._next_change_number()
        chg = ChangeRequest(
            change_number=chg_num,
            title=chg_in.title,
            description=chg_in.description,
            reason_for_change=chg_in.reason_for_change,
            impact_analysis=chg_in.impact_analysis,
            rollback_plan=chg_in.rollback_plan,
            category=chg_in.category.upper(),
            risk_level=chg_in.risk_level.upper(),
            status="PENDING_APPROVAL",
            requester_id=requester.id,
            assigned_cab_lead_id=chg_in.assigned_cab_lead_id,
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
        )
        self.db.add(chg)
        self.db.commit()
        self.db.refresh(chg)
        return chg

    def list_change_requests(self) -> List[ChangeRequest]:
        return self.db.query(ChangeRequest).order_by(ChangeRequest.created_at.desc()).all()

    def get_change_request(self, chg_id: int) -> ChangeRequest:
        chg = self.db.query(ChangeRequest).filter(ChangeRequest.id == chg_id).first()
        if not chg:
            raise NotFoundError("ChangeRequest", str(chg_id))
        return chg

    def update_status(self, chg_id: int, status_in: ChangeRequestStatusUpdate) -> ChangeRequest:
        chg = self.get_change_request(chg_id)
        normalized = status_in.status.upper()
        if normalized not in VALID_CHANGE_STATUSES:
            raise ValidationError(f"Invalid change request status '{status_in.status}'")
        chg.status = normalized
        chg.updated_at = datetime.now(timezone.utc)
        self.db.commit()
        self.db.refresh(chg)
        return chg
