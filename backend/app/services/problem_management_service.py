from datetime import datetime, timezone
from typing import List
from sqlalchemy import func, or_
from sqlalchemy.orm import Session
from app.core.exceptions import NotFoundError, ValidationError
from app.models.problem import Problem
from app.models.user import User
from app.schemas.problem import ProblemCreate, ProblemUpdate

VALID_PROBLEM_STATUSES = {"INVESTIGATING", "ROOT_CAUSE_IDENTIFIED", "KNOWN_ERROR", "RESOLVED", "CLOSED"}


class ProblemManagementService:
    def __init__(self, db: Session):
        self.db = db

    def _next_problem_number(self) -> str:
        year = datetime.now(timezone.utc).year
        max_id = self.db.query(func.max(Problem.id)).scalar() or 0
        candidate = 1000 + max_id + 1
        while self.db.query(Problem.id).filter(Problem.problem_number == f"PRB-{year}-{candidate}").first():
            candidate += 1
        return f"PRB-{year}-{candidate}"

    def create_problem(self, prb_in: ProblemCreate, owner: User) -> Problem:
        prb_num = self._next_problem_number()
        prb = Problem(
            problem_number=prb_num,
            title=prb_in.title,
            description=prb_in.description,
            root_cause=prb_in.root_cause,
            workaround=prb_in.workaround,
            status="INVESTIGATING",
            impact=prb_in.impact.upper(),
            owner_id=owner.id,
            department_id=prb_in.department_id,
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
        )
        self.db.add(prb)
        self.db.commit()
        self.db.refresh(prb)
        return prb

    def list_problems(self) -> List[Problem]:
        return self.db.query(Problem).order_by(Problem.created_at.desc()).all()

    def get_problem(self, problem_id: int) -> Problem:
        prb = self.db.query(Problem).filter(Problem.id == problem_id).first()
        if not prb:
            raise NotFoundError("Problem", str(problem_id))
        return prb

    def update_problem(self, problem_id: int, prb_in: ProblemUpdate) -> Problem:
        prb = self.get_problem(problem_id)
        now = datetime.now(timezone.utc)
        if prb_in.title is not None:
            prb.title = prb_in.title
        if prb_in.description is not None:
            prb.description = prb_in.description
        if prb_in.root_cause is not None:
            prb.root_cause = prb_in.root_cause
        if prb_in.workaround is not None:
            prb.workaround = prb_in.workaround
        if prb_in.impact is not None:
            prb.impact = prb_in.impact.upper()
        if prb_in.department_id is not None:
            prb.department_id = prb_in.department_id
        if prb_in.status is not None:
            normalized = prb_in.status.upper()
            if normalized not in VALID_PROBLEM_STATUSES:
                raise ValidationError(f"Invalid problem status '{prb_in.status}'")
            prb.status = normalized
            if normalized in {"RESOLVED", "CLOSED"} and prb.resolved_at is None:
                prb.resolved_at = now
        prb.updated_at = now
        self.db.commit()
        self.db.refresh(prb)
        return prb

    def find_known_error_matches(self, query_text: str) -> List[Problem]:
        pattern = f"%{query_text.strip()}%"
        return (
            self.db.query(Problem)
            .filter(
                Problem.status.in_(["KNOWN_ERROR", "RESOLVED"]),
                or_(
                    Problem.title.ilike(pattern),
                    Problem.root_cause.ilike(pattern),
                    Problem.workaround.ilike(pattern),
                ),
            )
            .order_by(Problem.created_at.desc())
            .all()
        )
