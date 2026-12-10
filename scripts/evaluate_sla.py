"""CLI worker to evaluate active ticket SLAs on a schedule or cron."""

import argparse
import os
import sys
from typing import Callable, Optional

from sqlalchemy.orm import Session

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend")))

from app.core.database import SessionLocal
from app.domain.sla_calculator import check_sla_status
from app.models.ticket import Ticket, TicketStatus
from app.services.sla_service import SLAService


def evaluate_sla_once(
    db: Session,
    *,
    dry_run: bool = False,
) -> dict:
    """Evaluate active tickets for SLA breaches; returns summary counts."""
    if not dry_run:
        new_breaches = SLAService(db).evaluate_all_active_tickets_sla()
        return {"dry_run": False, "detected_or_recorded": new_breaches}

    active_tickets = (
        db.query(Ticket)
        .filter(
            Ticket.status.notin_(
                [TicketStatus.RESOLVED.value, TicketStatus.CLOSED.value, TicketStatus.CANCELLED.value]
            )
        )
        .all()
    )
    overdue_count = 0
    for ticket in active_tickets:
        result = check_sla_status(
            ticket.created_at,
            ticket.first_response_due_at,
            ticket.first_responded_at,
            ticket.resolution_due_at,
            ticket.resolved_at,
        )
        if result["first_response_breached"] or result["resolution_breached"]:
            overdue_count += 1
    return {
        "dry_run": True,
        "scanned": len(active_tickets),
        "detected_or_recorded": overdue_count,
    }


def main(
    argv: Optional[list[str]] = None,
    session_factory: Callable[[], Session] = SessionLocal,
) -> int:
    parser = argparse.ArgumentParser(description="Evaluate active ticket SLA thresholds.")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Scan active tickets and report SLA breaches without mutating database state.",
    )
    args = parser.parse_args(argv)

    db = session_factory()
    try:
        summary = evaluate_sla_once(db, dry_run=args.dry_run)
        mode = "DRY-RUN" if summary["dry_run"] else "COMMIT"
        print(f"[SLA-WORKER:{mode}] breaches={summary['detected_or_recorded']}")
        return 0
    except Exception as exc:
        print(f"[SLA-WORKER:ERROR] {exc}", file=sys.stderr)
        return 1
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
