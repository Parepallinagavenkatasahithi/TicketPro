import os
import re
import uuid
from fastapi import APIRouter, Depends, UploadFile, File, Form, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.config import settings
from app.core.exceptions import AttachmentError, NotFoundError
from app.schemas.attachment import AttachmentOut
from app.models.ticket import TicketAttachment
from app.models.user import User
from app.security.rbac import get_current_user
from app.services.ticket_service import TicketService

router = APIRouter()

_SAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._-]")

_MAGIC_SIGNATURES = {
    "png": (b"\x89PNG\r\n\x1a\n",),
    "jpg": (b"\xff\xd8\xff",),
    "jpeg": (b"\xff\xd8\xff",),
    "gif": (b"GIF87a", b"GIF89a"),
    "pdf": (b"%PDF-",),
    "zip": (b"PK\x03\x04", b"PK\x05\x06", b"PK\x07\x08"),
    "docx": (b"PK\x03\x04",),
    "xlsx": (b"PK\x03\x04",),
    "gz": (b"\x1f\x8b",),
}
_EXECUTABLE_SIGNATURES = (b"MZ", b"\x7fELF", b"\xca\xfe\xba\xbe", b"\xcf\xfa\xed\xfe")
_TEXT_EXTENSIONS = {"txt", "csv", "log"}


def _validate_magic_bytes(ext: str, content: bytes) -> None:
    if any(content.startswith(sig) for sig in _EXECUTABLE_SIGNATURES):
        raise AttachmentError("Executable binary payloads are not permitted")
    if ext in _MAGIC_SIGNATURES:
        sample = content.lstrip() if ext == "pdf" else content
        if not any(sample.startswith(sig) for sig in _MAGIC_SIGNATURES[ext]):
            raise AttachmentError(f"File content does not match declared '.{ext}' format")
    elif ext in _TEXT_EXTENSIONS:
        if b"\x00" in content[:4096]:
            raise AttachmentError(f"Binary content is not permitted for '.{ext}' files")


def _sanitize_filename(raw_name: str) -> str:
    if not raw_name or "\x00" in raw_name or ".." in raw_name:
        raise AttachmentError("Invalid filename provided")
    base = os.path.basename(raw_name.replace("\\", "/")).strip()
    if not base or base in {".", ".."}:
        raise AttachmentError("Invalid filename provided")
    cleaned = _SAFE_FILENAME_RE.sub("_", base)
    return cleaned[:200]


@router.post("/tickets/{ticket_id}/attachments", response_model=AttachmentOut, status_code=status.HTTP_201_CREATED)
async def upload_attachment(
    ticket_id: int,
    file: UploadFile = File(...),
    comment_id: int = Form(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    ticket = TicketService(db).get_ticket_by_id(ticket_id, current_user)

    original_filename = _sanitize_filename(file.filename or "")

    ext = original_filename.rsplit(".", 1)[-1].lower() if "." in original_filename else ""
    if not ext or ext not in settings.ALLOWED_EXTENSIONS:
        raise AttachmentError(f"File extension '.{ext}' is not allowed")

    content = await file.read()
    file_size = len(content)
    if file_size == 0:
        raise AttachmentError("Uploaded file cannot be empty")

    max_bytes = settings.MAX_FILE_SIZE_MB * 1024 * 1024
    if file_size > max_bytes:
        raise AttachmentError(f"File exceeds maximum allowed size of {settings.MAX_FILE_SIZE_MB}MB")

    _validate_magic_bytes(ext, content)

    safe_storage_name = f"{uuid.uuid4().hex}.{ext}"
    upload_root = os.path.realpath(settings.UPLOAD_DIR)
    os.makedirs(upload_root, exist_ok=True)
    full_path = os.path.realpath(os.path.join(upload_root, safe_storage_name))
    if not full_path.startswith(upload_root + os.sep):
        raise AttachmentError("Invalid storage target path")

    with open(full_path, "wb") as f:
        f.write(content)

    attachment = TicketAttachment(
        ticket_id=ticket.id,
        comment_id=comment_id,
        uploader_id=current_user.id,
        file_name=original_filename,
        storage_path=f"/uploads/{safe_storage_name}",
        file_size=file_size,
        mime_type=file.content_type or "application/octet-stream"
    )
    db.add(attachment)
    db.commit()
    db.refresh(attachment)

    return AttachmentOut(
        id=attachment.id,
        ticket_id=attachment.ticket_id,
        comment_id=attachment.comment_id,
        uploader_id=attachment.uploader_id,
        uploader_name=current_user.full_name,
        file_name=attachment.file_name,
        storage_path=f"{settings.API_V1_STR}/tickets/{ticket.id}/attachments/{attachment.id}/download",
        file_size=attachment.file_size,
        mime_type=attachment.mime_type,
        created_at=attachment.created_at
    )


@router.get("/tickets/{ticket_id}/attachments/{attachment_id}/download")
def download_attachment(
    ticket_id: int,
    attachment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    TicketService(db).get_ticket_by_id(ticket_id, current_user)
    attachment = (
        db.query(TicketAttachment)
        .filter(TicketAttachment.id == attachment_id, TicketAttachment.ticket_id == ticket_id)
        .first()
    )
    if not attachment:
        raise NotFoundError("Attachment", str(attachment_id))

    stored_name = os.path.basename(attachment.storage_path)
    upload_root = os.path.realpath(settings.UPLOAD_DIR)
    full_path = os.path.realpath(os.path.join(upload_root, stored_name))
    if not full_path.startswith(upload_root + os.sep) or not os.path.isfile(full_path):
        raise NotFoundError("Attachment file", str(attachment_id))

    return FileResponse(
        path=full_path,
        filename=attachment.file_name,
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": f'attachment; filename="{_sanitize_filename(attachment.file_name)}"',
            "X-Content-Type-Options": "nosniff",
        },
    )
