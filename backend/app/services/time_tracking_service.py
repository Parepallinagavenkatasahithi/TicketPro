from datetime import datetime, timezone
from typing import Dict, List
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.models.time_tracking import TimeEntry
from app.schemas.time_tracking import TimeEntryCreate
from app.models.user import User
from app.core.exceptions import PermissionDeniedError, ValidationError
from app.services.ticket_service import TicketService


class TimeTrackingService:
    def __init__(self, db: Session):
        self.db = db

    def log_time(self, entry_in: TimeEntryCreate, user: User) -> TimeEntry:
        if user.role_name == "EMPLOYEE":
            raise PermissionDeniedError("Only support staff can log time entries")
        if entry_in.hours_spent <= 0 or entry_in.hours_spent > 24:
            raise ValidationError("hours_spent must be greater than 0 and at most 24")

        TicketService(self.db).get_ticket_by_id(entry_in.ticket_id, user)

        entry = TimeEntry(
            ticket_id=entry_in.ticket_id,
            user_id=user.id,
            hours_spent=entry_in.hours_spent,
            activity_type=entry_in.activity_type.upper(),
            description=entry_in.description,
            logged_at=datetime.now(timezone.utc)
        )
        self.db.add(entry)
        self.db.commit()
        self.db.refresh(entry)
        return entry

    def get_entries_for_ticket(self, ticket_id: int, current_user: User) -> List[TimeEntry]:
        TicketService(self.db).get_ticket_by_id(ticket_id, current_user)
        return (
            self.db.query(TimeEntry)
            .filter(TimeEntry.ticket_id == ticket_id)
            .order_by(TimeEntry.logged_at.desc())
            .all()
        )

    def get_effort_summary(self, ticket_id: int, current_user: User) -> Dict[str, object]:
        TicketService(self.db).get_ticket_by_id(ticket_id, current_user)
        rows = (
            self.db.query(
                TimeEntry.activity_type,
                func.sum(TimeEntry.hours_spent),
                func.count(TimeEntry.id),
            )
            .filter(TimeEntry.ticket_id == ticket_id)
            .group_by(TimeEntry.activity_type)
            .all()
        )
        by_activity: Dict[str, float] = {}
        total_hours = 0.0
        entry_count = 0
        for activity, hours_sum, cnt in rows:
            h = round(float(hours_sum or 0.0), 2)
            by_activity[activity] = h
            total_hours += h
            entry_count += int(cnt or 0)
        return {
            "ticket_id": ticket_id,
            "total_hours": round(total_hours, 2),
            "entry_count": entry_count,
            "by_activity": by_activity,
        }
