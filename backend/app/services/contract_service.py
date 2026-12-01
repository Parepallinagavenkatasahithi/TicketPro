from datetime import datetime, timedelta, timezone
from typing import List
from sqlalchemy.orm import Session
from app.core.exceptions import ValidationError
from app.models.contract import Contract
from app.schemas.contract import ContractCreate


def _as_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


class ContractService:
    def __init__(self, db: Session):
        self.db = db

    def list_contracts(self) -> List[Contract]:
        return self.db.query(Contract).order_by(Contract.end_date.asc()).all()

    def create_contract(self, c_in: ContractCreate) -> Contract:
        if _as_utc(c_in.end_date) <= _as_utc(c_in.start_date):
            raise ValidationError("Contract end_date must be strictly after start_date")
        c = Contract(**c_in.model_dump())
        self.db.add(c)
        self.db.commit()
        self.db.refresh(c)
        return c

    def get_expiring_contracts(self, days: int = 30) -> List[Contract]:
        now = datetime.now(timezone.utc)
        cutoff = now + timedelta(days=days)
        contracts = (
            self.db.query(Contract)
            .filter(Contract.status == "ACTIVE")
            .order_by(Contract.end_date.asc())
            .all()
        )
        return [c for c in contracts if now <= _as_utc(c.end_date) <= cutoff]
