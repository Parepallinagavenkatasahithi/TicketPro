from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.change_request import ChangeRequest
from app.models.user import User
from app.schemas.change_request import ChangeRequestCreate, ChangeRequestOut, ChangeRequestStatusUpdate
from app.security.rbac import require_permission, require_roles
from app.services.change_management_service import ChangeManagementService

router = APIRouter()


def _serialize_change_request(c: ChangeRequest) -> ChangeRequestOut:
    return ChangeRequestOut(
        id=c.id,
        change_number=c.change_number,
        title=c.title,
        description=c.description,
        reason_for_change=c.reason_for_change,
        impact_analysis=c.impact_analysis,
        rollback_plan=c.rollback_plan,
        category=c.category,
        risk_level=c.risk_level,
        status=c.status,
        requester_id=c.requester_id,
        requester_name=c.requester.full_name if c.requester else "User",
        assigned_cab_lead_id=c.assigned_cab_lead_id,
        assigned_cab_lead_name=c.cab_lead.full_name if c.cab_lead else None,
        scheduled_start_at=c.scheduled_start_at,
        scheduled_end_at=c.scheduled_end_at,
        created_at=c.created_at,
        updated_at=c.updated_at,
    )


@router.get("", response_model=List[ChangeRequestOut])
def list_change_requests(
    current_user: User = Depends(require_roles(["ADMIN", "MANAGER", "AGENT"])),
    db: Session = Depends(get_db),
):
    service = ChangeManagementService(db)
    return [_serialize_change_request(c) for c in service.list_change_requests()]


@router.post("", response_model=ChangeRequestOut, status_code=status.HTTP_201_CREATED)
def create_change_request(
    chg_in: ChangeRequestCreate,
    current_user: User = Depends(require_roles(["ADMIN", "MANAGER", "AGENT"])),
    db: Session = Depends(get_db),
):
    service = ChangeManagementService(db)
    return _serialize_change_request(service.create_change_request(chg_in, current_user))


@router.get("/{chg_id}", response_model=ChangeRequestOut)
def get_change_request(
    chg_id: int,
    current_user: User = Depends(require_roles(["ADMIN", "MANAGER", "AGENT"])),
    db: Session = Depends(get_db),
):
    return _serialize_change_request(ChangeManagementService(db).get_change_request(chg_id))


@router.put("/{chg_id}/status", response_model=ChangeRequestOut)
def update_change_request_status(
    chg_id: int,
    status_in: ChangeRequestStatusUpdate,
    current_user: User = Depends(require_permission("approvals.manage")),
    db: Session = Depends(get_db),
):
    return _serialize_change_request(ChangeManagementService(db).update_status(chg_id, status_in))
