from datetime import datetime, timezone
from typing import List, Optional
from sqlalchemy.orm import Session
from app.models.asset import Asset
from app.schemas.asset import AssetCreate, AssetUpdate
from app.core.exceptions import NotFoundError, ValidationError

VALID_ASSET_STATUSES = {"IN_USE", "AVAILABLE", "MAINTENANCE", "RETIRED", "DISPOSED"}


def calculate_straight_line_book_value(
    purchase_cost: Optional[float],
    purchase_date: Optional[datetime],
    useful_life_years: int = 4,
    salvage_value: float = 0.0,
    as_of: Optional[datetime] = None,
) -> float:
    """Compute straight-line depreciated book value bounded at salvage_value."""
    if not purchase_cost or purchase_cost <= 0:
        return 0.0
    if not purchase_date or useful_life_years <= 0:
        return round(purchase_cost, 2)
    ref = as_of or datetime.now(timezone.utc)
    if ref.tzinfo is None:
        ref = ref.replace(tzinfo=timezone.utc)
    p_date = purchase_date.replace(tzinfo=timezone.utc) if purchase_date.tzinfo is None else purchase_date
    elapsed_years = max(0.0, (ref - p_date).days / 365.25)
    annual_dep = max(0.0, (purchase_cost - salvage_value) / useful_life_years)
    book_val = max(salvage_value, purchase_cost - annual_dep * elapsed_years)
    return round(book_val, 2)


class AssetService:
    def __init__(self, db: Session):
        self.db = db

    def list_assets(
        self,
        category: Optional[str] = None,
        status: Optional[str] = None,
        search: Optional[str] = None,
        skip: int = 0,
        limit: int = 100,
    ) -> List[Asset]:
        query = self.db.query(Asset)
        if category:
            query = query.filter(Asset.category == category.upper())
        if status:
            query = query.filter(Asset.status == status.upper())
        if search:
            pattern = f"%{search}%"
            query = query.filter((Asset.asset_tag.ilike(pattern)) | (Asset.name.ilike(pattern)))
        return query.order_by(Asset.created_at.desc()).offset(skip).limit(limit).all()

    def count_assets(
        self,
        category: Optional[str] = None,
        status: Optional[str] = None,
        search: Optional[str] = None,
    ) -> int:
        query = self.db.query(Asset)
        if category:
            query = query.filter(Asset.category == category.upper())
        if status:
            query = query.filter(Asset.status == status.upper())
        if search:
            pattern = f"%{search}%"
            query = query.filter((Asset.asset_tag.ilike(pattern)) | (Asset.name.ilike(pattern)))
        return query.count()

    def get_asset(self, asset_id: int) -> Asset:
        asset = self.db.query(Asset).filter(Asset.id == asset_id).first()
        if not asset:
            raise NotFoundError("Asset", str(asset_id))
        return asset

    def create_asset(self, asset_in: AssetCreate) -> Asset:
        existing = self.db.query(Asset).filter(Asset.asset_tag == asset_in.asset_tag).first()
        if existing:
            raise ValidationError(f"Asset tag '{asset_in.asset_tag}' already exists")
        normalized_status = asset_in.status.upper()
        if normalized_status not in VALID_ASSET_STATUSES:
            raise ValidationError(f"Invalid asset status '{asset_in.status}'")
        asset = Asset(
            asset_tag=asset_in.asset_tag,
            name=asset_in.name,
            category=asset_in.category.upper(),
            model_number=asset_in.model_number,
            serial_number=asset_in.serial_number,
            status=normalized_status,
            assigned_to_user_id=asset_in.assigned_to_user_id,
            department_id=asset_in.department_id,
            location=asset_in.location,
            purchase_cost=asset_in.purchase_cost,
            vendor_name=asset_in.vendor_name,
            notes=asset_in.notes,
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
        )
        self.db.add(asset)
        self.db.commit()
        self.db.refresh(asset)
        return asset

    def update_asset(self, asset_id: int, asset_in: AssetUpdate) -> Asset:
        asset = self.get_asset(asset_id)
        if asset_in.name is not None:
            asset.name = asset_in.name
        if asset_in.category is not None:
            asset.category = asset_in.category.upper()
        if asset_in.status is not None:
            normalized_status = asset_in.status.upper()
            if normalized_status not in VALID_ASSET_STATUSES:
                raise ValidationError(f"Invalid asset status '{asset_in.status}'")
            asset.status = normalized_status
        if asset_in.assigned_to_user_id is not None:
            asset.assigned_to_user_id = asset_in.assigned_to_user_id
        if asset_in.department_id is not None:
            asset.department_id = asset_in.department_id
        if asset_in.location is not None:
            asset.location = asset_in.location
        if asset_in.notes is not None:
            asset.notes = asset_in.notes
        asset.updated_at = datetime.now(timezone.utc)
        self.db.commit()
        self.db.refresh(asset)
        return asset

    def delete_asset(self, asset_id: int) -> None:
        asset = self.get_asset(asset_id)
        self.db.delete(asset)
        self.db.commit()
