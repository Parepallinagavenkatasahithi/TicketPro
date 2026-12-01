from typing import List, Optional
from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.announcement import Announcement
from app.models.user import User
from app.schemas.announcement import AnnouncementOut, AnnouncementCreate, AnnouncementUpdate
from app.services.announcement_service import AnnouncementService
from app.security.rbac import get_current_user, require_permission

router = APIRouter()


def _serialize_announcement(a: Announcement) -> AnnouncementOut:
    return AnnouncementOut(
        id=a.id,
        title=a.title,
        content=a.content,
        priority=a.priority,
        target_audience=a.target_audience,
        status=a.status,
        author_id=a.author_id,
        author_name=a.author.full_name if a.author else "Admin",
        published_at=a.published_at,
        scheduled_for=a.scheduled_for,
        created_at=a.created_at,
    )


@router.get("", response_model=List[AnnouncementOut])
def get_announcements(
    status: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = AnnouncementService(db)
    announcements = service.list_announcements(current_user=current_user, status=status)
    return [_serialize_announcement(a) for a in announcements]


@router.post("", response_model=AnnouncementOut, status_code=status.HTTP_201_CREATED)
def create_announcement(
    announcement_in: AnnouncementCreate,
    current_user: User = Depends(require_permission("announcements.create")),
    db: Session = Depends(get_db),
):
    service = AnnouncementService(db)
    a = service.create_announcement(announcement_in, current_user)
    return _serialize_announcement(a)


@router.put("/{announcement_id}", response_model=AnnouncementOut)
def update_announcement(
    announcement_id: int,
    announcement_in: AnnouncementUpdate,
    current_user: User = Depends(require_permission("announcements.create")),
    db: Session = Depends(get_db),
):
    service = AnnouncementService(db)
    return _serialize_announcement(service.update_announcement(announcement_id, announcement_in))


@router.delete("/{announcement_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_announcement(
    announcement_id: int,
    current_user: User = Depends(require_permission("announcements.create")),
    db: Session = Depends(get_db),
):
    service = AnnouncementService(db)
    service.delete_announcement(announcement_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
