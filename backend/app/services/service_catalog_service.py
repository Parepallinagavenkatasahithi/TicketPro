from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional
from sqlalchemy.orm import Session
from app.core.exceptions import NotFoundError
from app.models.service_catalog import ServiceCatalogCategory, ServiceCatalogItem
from app.models.ticket import TicketCategory, TicketPriority
from app.models.user import User
from app.schemas.approval import ApprovalRequestCreate
from app.schemas.service_catalog import ServiceCatalogCategoryCreate, ServiceCatalogItemCreate
from app.schemas.ticket import TicketCreate
from app.services.approval_service import ApprovalService
from app.services.ticket_service import TicketService


class ServiceCatalogService:
    def __init__(self, db: Session):
        self.db = db

    def list_categories(self) -> List[ServiceCatalogCategory]:
        return (
            self.db.query(ServiceCatalogCategory)
            .filter(ServiceCatalogCategory.is_active.is_(True))
            .order_by(ServiceCatalogCategory.display_order.asc())
            .all()
        )

    def create_category(self, cat_in: ServiceCatalogCategoryCreate) -> ServiceCatalogCategory:
        cat = ServiceCatalogCategory(**cat_in.model_dump())
        self.db.add(cat)
        self.db.commit()
        self.db.refresh(cat)
        return cat

    def list_items(self) -> List[ServiceCatalogItem]:
        return (
            self.db.query(ServiceCatalogItem)
            .filter(ServiceCatalogItem.is_active.is_(True))
            .all()
        )

    def create_item(self, item_in: ServiceCatalogItemCreate) -> ServiceCatalogItem:
        item = ServiceCatalogItem(**item_in.model_dump())
        self.db.add(item)
        self.db.commit()
        self.db.refresh(item)
        return item

    def request_catalog_item(
        self, item_id: int, requester: User, notes: Optional[str] = None
    ) -> Dict[str, object]:
        item = (
            self.db.query(ServiceCatalogItem)
            .filter(ServiceCatalogItem.id == item_id, ServiceCatalogItem.is_active.is_(True))
            .first()
        )
        if not item:
            raise NotFoundError("ServiceCatalogItem", str(item_id))

        category = self.db.query(TicketCategory).filter(TicketCategory.is_active.is_(True)).first()
        if not category:
            raise NotFoundError("TicketCategory", "active")

        ticket = TicketService(self.db).create_ticket(
            TicketCreate(
                title=f"Service Request: {item.name}",
                description=notes or item.full_description or item.short_description,
                category_id=category.id,
                priority=TicketPriority.MEDIUM,
                department_id=item.target_department_id or requester.department_id or 1,
                contact_method="PORTAL",
            ),
            requester,
        )
        if item.estimated_fulfillment_hours and item.estimated_fulfillment_hours > 0:
            base = ticket.created_at or datetime.now(timezone.utc)
            if base.tzinfo is None:
                base = base.replace(tzinfo=timezone.utc)
            ticket.resolution_due_at = base + timedelta(hours=float(item.estimated_fulfillment_hours))
            self.db.commit()
            self.db.refresh(ticket)

        approval_id = None
        if item.requires_approval:
            approver = (
                self.db.query(User)
                .filter(User.is_active.is_(True), User.role_name.in_(["MANAGER", "ADMIN"]))
                .first()
            )
            if approver:
                approval_req = ApprovalService(self.db).create_approval_request(
                    ApprovalRequestCreate(
                        ticket_id=ticket.id,
                        title=f"Approval for {item.name}",
                        rationale=notes or f"Catalog item request ({item.name})",
                        approver_ids=[approver.id],
                    ),
                    requester,
                )
                approval_id = approval_req.id

        return {
            "ticket_id": ticket.id,
            "ticket_number": ticket.ticket_number,
            "approval_id": approval_id,
            "requires_approval": bool(item.requires_approval),
        }
