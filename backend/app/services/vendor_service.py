from typing import List
from sqlalchemy.orm import Session
from app.models.vendor import Vendor, SoftwareLicense
from app.schemas.vendor import VendorCreate, SoftwareLicenseCreate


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

    def list_licenses(self, skip: int = 0, limit: int = 100) -> List[SoftwareLicense]:
        return self.db.query(SoftwareLicense).order_by(SoftwareLicense.software_name.asc()).offset(skip).limit(limit).all()

    def count_licenses(self) -> int:
        return self.db.query(SoftwareLicense).count()

    def create_license(self, lic_in: SoftwareLicenseCreate) -> SoftwareLicense:
        lic = SoftwareLicense(**lic_in.model_dump())
        self.db.add(lic)
        self.db.commit()
        self.db.refresh(lic)
        return lic
