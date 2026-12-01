from typing import List
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.problem import Problem
from app.models.user import User
from app.schemas.problem import ProblemCreate, ProblemOut, ProblemUpdate
from app.security.rbac import require_roles
from app.services.problem_management_service import ProblemManagementService

router = APIRouter()


def _serialize_problem(p: Problem) -> ProblemOut:
    return ProblemOut(
        id=p.id,
        problem_number=p.problem_number,
        title=p.title,
        description=p.description,
        root_cause=p.root_cause,
        workaround=p.workaround,
        status=p.status,
        impact=p.impact,
        owner_id=p.owner_id,
        owner_name=p.owner.full_name if p.owner else "Owner",
        department_id=p.department_id,
        department_name=p.department.name if p.department else None,
        resolved_at=p.resolved_at,
        created_at=p.created_at,
    )


@router.get("", response_model=List[ProblemOut])
def list_problems(
    current_user: User = Depends(require_roles(["ADMIN", "MANAGER", "AGENT"])),
    db: Session = Depends(get_db),
):
    return [_serialize_problem(p) for p in ProblemManagementService(db).list_problems()]


@router.get("/known-errors", response_model=List[ProblemOut])
def search_known_errors(
    q: str = Query(..., min_length=2),
    current_user: User = Depends(require_roles(["ADMIN", "MANAGER", "AGENT"])),
    db: Session = Depends(get_db),
):
    return [_serialize_problem(p) for p in ProblemManagementService(db).find_known_error_matches(q)]


@router.post("", response_model=ProblemOut, status_code=status.HTTP_201_CREATED)
def create_problem(
    prb_in: ProblemCreate,
    current_user: User = Depends(require_roles(["ADMIN", "MANAGER", "AGENT"])),
    db: Session = Depends(get_db),
):
    return _serialize_problem(ProblemManagementService(db).create_problem(prb_in, current_user))


@router.put("/{problem_id}", response_model=ProblemOut)
def update_problem(
    problem_id: int,
    prb_in: ProblemUpdate,
    current_user: User = Depends(require_roles(["ADMIN", "MANAGER", "AGENT"])),
    db: Session = Depends(get_db),
):
    return _serialize_problem(ProblemManagementService(db).update_problem(problem_id, prb_in))
