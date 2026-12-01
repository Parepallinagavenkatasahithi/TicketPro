from datetime import datetime, timezone
from typing import List, Optional
from sqlalchemy import or_
from sqlalchemy.orm import Session
from app.models.announcement import Announcement, AnnouncementStatus
from app.models.user import User
from app.schemas.announcement import AnnouncementCreate, AnnouncementUpdate
from app.services.notification_service import NotificationService
from app.core.exceptions import NotFoundError


class AnnouncementService:
    def __init__(self, db: Session):
        self.db = db

    def list_announcements(
        self,
        current_user: Optional[User] = None,
        status: Optional[str] = None,
        limit: int = 50,
    ) -> List[Announcement]:
        query = self.db.query(Announcement)
        now = datetime.now(timezone.utc)
        if status:
            query = query.filter(Announcement.status == status.upper())
        elif current_user and current_user.role_name == "EMPLOYEE":
            query = query.filter(
                Announcement.status == AnnouncementStatus.PUBLISHED.value,
                or_(Announcement.scheduled_for.is_(None), Announcement.scheduled_for <= now),
            )

        if current_user and current_user.role_name == "EMPLOYEE":
            query = query.filter(or_(Announcement.scheduled_for.is_(None), Announcement.scheduled_for <= now))

        return query.order_by(Announcement.created_at.desc()).limit(limit).all()

    def create_announcement(self, announcement_in: AnnouncementCreate, author: User) -> Announcement:
        now = datetime.now(timezone.utc)
        pub_at = now if announcement_in.status.upper() == AnnouncementStatus.PUBLISHED.value else None

        announcement = Announcement(
            title=announcement_in.title,
            content=announcement_in.content,
            priority=announcement_in.priority.upper(),
            target_audience=announcement_in.target_audience.upper(),
            status=announcement_in.status.upper(),
            author_id=author.id,
            published_at=pub_at,
            scheduled_for=announcement_in.scheduled_for,
            created_at=now,
            updated_at=now,
        )
        self.db.add(announcement)
        self.db.commit()
        self.db.refresh(announcement)

        if announcement.status == AnnouncementStatus.PUBLISHED.value:
            notif_service = NotificationService(self.db)
            users = self.db.query(User).filter(User.is_active.is_(True)).all()
            for u in users:
                notif_service.create_notification(
                    user_id=u.id,
                    title=f"ANNOUNCEMENT: {announcement.title}",
                    message=announcement.content[:150] + "...",
                    notification_type="ANNOUNCEMENT",
                    reference_id=str(announcement.id),
                )

        return announcement

    def update_announcement(self, announcement_id: int, announcement_in: AnnouncementUpdate) -> Announcement:
        announcement = self.db.query(Announcement).filter(Announcement.id == announcement_id).first()
        if not announcement:
            raise NotFoundError("Announcement", str(announcement_id))

        now = datetime.now(timezone.utc)
        if announcement_in.title is not None:
            announcement.title = announcement_in.title
        if announcement_in.content is not None:
            announcement.content = announcement_in.content
        if announcement_in.priority is not None:
            announcement.priority = announcement_in.priority.upper()
        if announcement_in.target_audience is not None:
            announcement.target_audience = announcement_in.target_audience.upper()
        if announcement_in.scheduled_for is not None:
            announcement.scheduled_for = announcement_in.scheduled_for
        if announcement_in.status is not None:
            new_status = announcement_in.status.upper()
            announcement.status = new_status
            if new_status == AnnouncementStatus.PUBLISHED.value and announcement.published_at is None:
                announcement.published_at = now

        announcement.updated_at = now
        self.db.commit()
        self.db.refresh(announcement)
        return announcement

    def delete_announcement(self, announcement_id: int) -> None:
        announcement = self.db.query(Announcement).filter(Announcement.id == announcement_id).first()
        if not announcement:
            raise NotFoundError("Announcement", str(announcement_id))
        self.db.delete(announcement)
        self.db.commit()
