from datetime import datetime, timezone
from typing import List, Optional
from sqlalchemy.orm import Session
from app.core.exceptions import NotFoundError, ValidationError
from app.models.on_call import OnCallRotation, OnCallShift
from app.schemas.on_call import OnCallRotationCreate, OnCallShiftCreate


def _as_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


class OnCallService:
    def __init__(self, db: Session):
        self.db = db

    def list_rotations(self) -> List[OnCallRotation]:
        return self.db.query(OnCallRotation).filter(OnCallRotation.is_active.is_(True)).all()

    def create_rotation(self, rot_in: OnCallRotationCreate) -> OnCallRotation:
        rot = OnCallRotation(**rot_in.model_dump())
        self.db.add(rot)
        self.db.commit()
        self.db.refresh(rot)
        return rot

    def create_shift(self, shift_in: OnCallShiftCreate) -> OnCallShift:
        rotation = (
            self.db.query(OnCallRotation).filter(OnCallRotation.id == shift_in.rotation_id).first()
        )
        if not rotation:
            raise NotFoundError("OnCallRotation", str(shift_in.rotation_id))

        start_utc = _as_utc(shift_in.start_at)
        end_utc = _as_utc(shift_in.end_at)
        if start_utc >= end_utc:
            raise ValidationError("On-call shift end_at must be strictly after start_at")

        existing_shifts = (
            self.db.query(OnCallShift)
            .filter(OnCallShift.rotation_id == shift_in.rotation_id)
            .all()
        )
        for existing in existing_shifts:
            ex_start = _as_utc(existing.start_at)
            ex_end = _as_utc(existing.end_at)
            if start_utc < ex_end and end_utc > ex_start:
                raise ValidationError("On-call shift overlaps an existing shift in this rotation")

        shift = OnCallShift(**shift_in.model_dump())
        self.db.add(shift)
        self.db.commit()
        self.db.refresh(shift)
        return shift

    def get_active_shifts(self, at_time: Optional[datetime] = None) -> List[OnCallShift]:
        ref = _as_utc(at_time or datetime.now(timezone.utc))
        shifts = (
            self.db.query(OnCallShift)
            .join(OnCallRotation, OnCallShift.rotation_id == OnCallRotation.id)
            .filter(OnCallRotation.is_active.is_(True))
            .all()
        )
        return [s for s in shifts if _as_utc(s.start_at) <= ref <= _as_utc(s.end_at)]
