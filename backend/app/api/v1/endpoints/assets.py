from typing import List, Optional
from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session
from app.api.deps import PaginationParams
from app.core.database import get_db
from app.models.asset import Asset
from app.models.user import User
from app.schemas.asset import AssetCreate, AssetOut, AssetUpdate
from app.security.rbac import require_permission, require_roles
from app.services.asset_service import AssetService

router = APIRouter()


def _serialize_asset(a: Asset) -> AssetOut:
    return AssetOut(
        id=a.id,
        asset_tag=a.asset_tag,
        name=a.name,
        category=a.category,
        model_number=a.model_number,
        serial_number=a.serial_number,
        status=a.status,
        assigned_to_user_id=a.assigned_to_user_id,
        assigned_to_user_name=a.assigned_user.full_name if a.assigned_user else None,
        department_id=a.department_id,
        department_name=a.department.name if a.department else None,
        location=a.location,
        purchase_date=a.purchase_date,
        warranty_expiry_date=a.warranty_expiry_date,
        purchase_cost=a.purchase_cost,
        vendor_name=a.vendor_name,
        notes=a.notes,
        created_at=a.created_at,
        updated_at=a.updated_at,
    )


@router.get("", response_model=List[AssetOut])
def list_assets(
    response: Response,
    category: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(require_roles(["ADMIN", "MANAGER", "AGENT"])),
    db: Session = Depends(get_db),
):
    service = AssetService(db)
    total = service.count_assets(category=category, status=status, search=search)
    assets = service.list_assets(
        category=category, status=status, search=search, skip=pagination.skip, limit=pagination.limit
    )
    response.headers["X-Total-Count"] = str(total)
    return [_serialize_asset(a) for a in assets]


@router.post("", response_model=AssetOut, status_code=status.HTTP_201_CREATED)
def create_asset(
    asset_in: AssetCreate,
    current_user: User = Depends(require_permission("settings.manage")),
    db: Session = Depends(get_db),
):
    service = AssetService(db)
    return _serialize_asset(service.create_asset(asset_in))


@router.get("/{asset_id}", response_model=AssetOut)
def get_asset(
    asset_id: int,
    current_user: User = Depends(require_roles(["ADMIN", "MANAGER", "AGENT"])),
    db: Session = Depends(get_db),
):
    return _serialize_asset(AssetService(db).get_asset(asset_id))


@router.put("/{asset_id}", response_model=AssetOut)
def update_asset(
    asset_id: int,
    asset_in: AssetUpdate,
    current_user: User = Depends(require_permission("settings.manage")),
    db: Session = Depends(get_db),
):
    return _serialize_asset(AssetService(db).update_asset(asset_id, asset_in))


@router.delete("/{asset_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_asset(
    asset_id: int,
    current_user: User = Depends(require_permission("settings.manage")),
    db: Session = Depends(get_db),
):
    AssetService(db).delete_asset(asset_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
