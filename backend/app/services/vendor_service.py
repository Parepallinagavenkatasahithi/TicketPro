from datetime import datetime, timezone
from typing import List
from sqlalchemy.orm import Session
from app.core.exceptions import NotFoundError, ValidationError
from app.models.vendor import SoftwareLicense, Vendor
from app.schemas.vendor import SoftwareLicenseCreate, VendorCreate, VendorUpdate


class VendorService:
    def __init__(self, db: Session):
        self.db = db

    def list_vendors(self, skip: int = 0, limit: int = 100) -> List[Vendor]:
        return self.db.query(Vendor).order_by(Vendor.name.asc()).offset(skip).limit(limit).all()

    def count_vendors(self) -> int:
        return self.db.query(Vendor).count()

    def create_vendor(self, vendor_in: VendorCreate) -> Vendor:
        v = Vendor(**vendor_in.model_dump())
        self.db.add(v)
        self.db.commit()
        self.db.refresh(v)
        return v

    def update_vendor(self, vendor_id: int, vendor_in: VendorUpdate) -> Vendor:
        vendor = self.db.query(Vendor).filter(Vendor.id == vendor_id).first()
        if not vendor:
            raise NotFoundError("Vendor", str(vendor_id))
        for field, value in vendor_in.model_dump(exclude_unset=True).items():
            setattr(vendor, field, value)
        vendor.updated_at = datetime.now(timezone.utc)
        self.db.commit()
        self.db.refresh(vendor)
        return vendor

    def list_licenses(self, skip: int = 0, limit: int = 100) -> List[SoftwareLicense]:
        return (
            self.db.query(SoftwareLicense)
            .order_by(SoftwareLicense.software_name.asc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    def count_licenses(self) -> int:
        return self.db.query(SoftwareLicense).count()

    def create_license(self, lic_in: SoftwareLicenseCreate) -> SoftwareLicense:
        if lic_in.total_seats < 1:
            raise ValidationError("total_seats must be at least 1")
        if lic_in.allocated_seats < 0 or lic_in.allocated_seats > lic_in.total_seats:
            raise ValidationError("allocated_seats cannot exceed total_seats or be negative")
        lic = SoftwareLicense(**lic_in.model_dump())
        self.db.add(lic)
        self.db.commit()
        self.db.refresh(lic)
        return lic

    def allocate_license_seats(self, license_id: int, delta: int) -> SoftwareLicense:
        lic = self.db.query(SoftwareLicense).filter(SoftwareLicense.id == license_id).first()
        if not lic:
            raise NotFoundError("SoftwareLicense", str(license_id))
        updated_allocated = (lic.allocated_seats or 0) + delta
        if updated_allocated < 0:
            raise ValidationError("Cannot release more seats than currently allocated")
        if updated_allocated > lic.total_seats:
            raise ValidationError("Seat allocation exceeds total purchased license seats")
        lic.allocated_seats = updated_allocated
        lic.updated_at = datetime.now(timezone.utc)
        self.db.commit()
        self.db.refresh(lic)
        return lic
