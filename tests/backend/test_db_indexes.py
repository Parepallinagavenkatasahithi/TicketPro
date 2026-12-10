from sqlalchemy import create_engine, inspect

from app.core.database import Base
from app.models.audit import AuditLog
from app.models.notification import Notification
from app.models.ticket import Ticket


def test_composite_indexes_declared_and_created():
    ticket_idx_names = {idx.name for idx in Ticket.__table__.indexes}
    assert {
        "ix_tickets_status_priority",
        "ix_tickets_assigned_status",
        "ix_tickets_dept_created",
    }.issubset(ticket_idx_names)

    notif_idx_names = {idx.name for idx in Notification.__table__.indexes}
    assert "ix_notifications_user_read" in notif_idx_names

    audit_idx_names = {idx.name for idx in AuditLog.__table__.indexes}
    assert "ix_audit_logs_resource_created" in audit_idx_names

    mem_engine = create_engine("sqlite:///:memory:")
    try:
        Base.metadata.create_all(bind=mem_engine)
        inspector = inspect(mem_engine)
        created_ticket_indexes = {idx["name"] for idx in inspector.get_indexes("tickets")}
        assert {
            "ix_tickets_status_priority",
            "ix_tickets_assigned_status",
            "ix_tickets_dept_created",
        }.issubset(created_ticket_indexes)

        created_notif_indexes = {idx["name"] for idx in inspector.get_indexes("notifications")}
        assert "ix_notifications_user_read" in created_notif_indexes

        created_audit_indexes = {idx["name"] for idx in inspector.get_indexes("audit_logs")}
        assert "ix_audit_logs_resource_created" in created_audit_indexes
    finally:
        mem_engine.dispose()
