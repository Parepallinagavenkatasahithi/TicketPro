from typing import List, Optional
from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session
from app.api.deps import PaginationParams
from app.core.database import get_db
from app.schemas.audit import AuditLogOut
from app.services.audit_service import AuditService
from app.security.rbac import require_permission
from app.models.user import User

router = APIRouter()


@router.get("", response_model=List[AuditLogOut])
def get_audit_logs(
    response: Response,
    resource_type: Optional[str] = None,
    action: Optional[str] = None,
    actor_id: Optional[int] = None,
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(require_permission("audit.view")),
    db: Session = Depends(get_db),
):
    service = AuditService(db)
    total = service.count_logs(resource_type=resource_type, action=action, actor_id=actor_id)
    logs = service.get_logs(
        resource_type=resource_type,
        action=action,
        actor_id=actor_id,
        skip=pagination.skip,
        limit=pagination.limit,
    )
    response.headers["X-Total-Count"] = str(total)
    return [
        AuditLogOut(
            id=log.id,
            actor_id=log.actor_id,
            actor_name=log.actor.full_name if log.actor else "System",
            action=log.action,
            resource_type=log.resource_type,
            resource_id=log.resource_id,
            changes_json=log.changes_json,
            ip_address=log.ip_address,
            user_agent=log.user_agent,
            created_at=log.created_at,
        )
        for log in logs
    ]
