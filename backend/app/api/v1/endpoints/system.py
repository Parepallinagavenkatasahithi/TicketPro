from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.exceptions import NotFoundError
from app.schemas.system import SystemSettingOut, SystemSettingUpdate, IntegrationOut, IntegrationUpdate
from app.models.system import SystemSetting, Integration
from app.services.audit_service import AuditService
from app.security.rbac import require_permission
from app.models.user import User

router = APIRouter()


@router.get("/settings", response_model=List[SystemSettingOut])
def get_system_settings(current_user: User = Depends(require_permission("settings.manage")), db: Session = Depends(get_db)):
    settings = db.query(SystemSetting).all()
    return [SystemSettingOut.model_validate(s) for s in settings]


@router.put("/settings/{key}", response_model=SystemSettingOut)
def update_system_setting(
    key: str,
    setting_in: SystemSettingUpdate,
    current_user: User = Depends(require_permission("settings.manage")),
    db: Session = Depends(get_db),
):
    setting = db.query(SystemSetting).filter(SystemSetting.key == key).first()
    if not setting:
        raise NotFoundError("SystemSetting", key)
    old_value = setting.value
    setting.value = setting_in.value
    setting.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(setting)

    AuditService(db).log_event(
        action="SYSTEM_SETTING_UPDATED",
        resource_type="SYSTEM_SETTING",
        actor_id=current_user.id,
        resource_id=key,
        changes_json={"key": key, "old_value": old_value, "new_value": setting_in.value},
    )
    return SystemSettingOut.model_validate(setting)


@router.get("/integrations", response_model=List[IntegrationOut])
def get_integrations(current_user: User = Depends(require_permission("settings.manage")), db: Session = Depends(get_db)):
    integrations = db.query(Integration).all()
    return [IntegrationOut.model_validate(i) for i in integrations]


@router.put("/integrations/{integration_id}", response_model=IntegrationOut)
def update_integration(
    integration_id: int,
    integ_in: IntegrationUpdate,
    current_user: User = Depends(require_permission("settings.manage")),
    db: Session = Depends(get_db)
):
    integ = db.query(Integration).filter(Integration.id == integration_id).first()
    if not integ:
        raise NotFoundError("Integration", str(integration_id))
    integ.is_active = integ_in.is_active
    if integ_in.config_json:
        integ.config_json = integ_in.config_json
    db.commit()
    db.refresh(integ)
    return IntegrationOut.model_validate(integ)
