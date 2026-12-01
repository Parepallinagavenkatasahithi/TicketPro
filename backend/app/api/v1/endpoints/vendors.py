from typing import List
from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session
from app.api.deps import PaginationParams
from app.core.database import get_db
from app.schemas.vendor import VendorOut, VendorCreate, SoftwareLicenseOut, SoftwareLicenseCreate
from app.services.vendor_service import VendorService
from app.security.rbac import require_permission, require_roles
from app.models.user import User

router = APIRouter()


@router.get("", response_model=List[VendorOut])
def list_vendors(
    response: Response,
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(require_roles(["ADMIN", "MANAGER", "AGENT"])),
    db: Session = Depends(get_db),
):
    service = VendorService(db)
    total = service.count_vendors()
    vendors = service.list_vendors(skip=pagination.skip, limit=pagination.limit)
    response.headers["X-Total-Count"] = str(total)
    return [VendorOut.model_validate(v) for v in vendors]

@router.post("", response_model=VendorOut, status_code=status.HTTP_201_CREATED)
def create_vendor(
    vendor_in: VendorCreate,
    current_user: User = Depends(require_permission("settings.manage")),
    db: Session = Depends(get_db)
):
    service = VendorService(db)
    v = service.create_vendor(vendor_in)
    return VendorOut.model_validate(v)

@router.get("/licenses", response_model=List[SoftwareLicenseOut])
def list_licenses(
    response: Response,
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(require_roles(["ADMIN", "MANAGER", "AGENT"])),
    db: Session = Depends(get_db),
):
    service = VendorService(db)
    total = service.count_licenses()
    lics = service.list_licenses(skip=pagination.skip, limit=pagination.limit)
    response.headers["X-Total-Count"] = str(total)
    results = []
    for lic in lics:
        results.append(SoftwareLicenseOut(
            id=lic.id,
            vendor_id=lic.vendor_id,
            vendor_name=lic.vendor.name if lic.vendor else None,
            software_name=lic.software_name,
            license_key=lic.license_key,
            license_type=lic.license_type,
            total_seats=lic.total_seats,
            allocated_seats=lic.allocated_seats,
            cost_per_seat=lic.cost_per_seat,
            purchase_date=lic.purchase_date,
            expiry_date=lic.expiry_date,
            is_active=lic.is_active,
            created_at=lic.created_at,
            updated_at=lic.updated_at
        ))
    return results

@router.post("/licenses", response_model=SoftwareLicenseOut, status_code=status.HTTP_201_CREATED)
def create_license(
    lic_in: SoftwareLicenseCreate,
    current_user: User = Depends(require_permission("settings.manage")),
    db: Session = Depends(get_db)
):
    service = VendorService(db)
    lic = service.create_license(lic_in)
    return SoftwareLicenseOut.model_validate(lic)
