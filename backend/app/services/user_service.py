from typing import List, Optional
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.models.user import User, Role
from app.schemas.user import UserCreate, UserUpdate
from app.core.security import get_password_hash
from app.core.exceptions import NotFoundError, ValidationError


class UserService:
    def __init__(self, db: Session):
        self.db = db

    def get_users(self, role: Optional[str] = None, department_id: Optional[int] = None, search: Optional[str] = None) -> List[User]:
        query = self.db.query(User)
        if role:
            query = query.filter(User.role_name == role.upper())
        if department_id:
            query = query.filter(User.department_id == department_id)
        if search:
            search_pattern = f"%{search}%"
            query = query.filter(
                (User.full_name.ilike(search_pattern)) |
                (User.email.ilike(search_pattern)) |
                (User.employee_id.ilike(search_pattern))
            )
        return query.order_by(User.id.desc()).all()

    def get_user_by_id(self, user_id: int) -> User:
        user = self.db.query(User).filter(User.id == user_id).first()
        if not user:
            raise NotFoundError("User", str(user_id))
        return user

    def create_user(self, user_in: UserCreate) -> User:
        normalized_email = user_in.email.strip().lower()
        existing = self.db.query(User).filter(func.lower(User.email) == normalized_email).first()
        if existing:
            raise ValidationError("Email already in use")

        clean_name = user_in.full_name.strip()
        if not clean_name:
            raise ValidationError("Full name cannot be blank")

        role_key = user_in.role_name.strip().upper()
        role = self.db.query(Role).filter(Role.name == role_key).first()
        if not role:
            raise ValidationError(f"Unknown role '{user_in.role_name}'")

        max_id = self.db.query(func.max(User.id)).scalar() or 0
        candidate = 1000 + max_id + 1
        while self.db.query(User).filter(User.employee_id == f"EMP-{candidate}").first():
            candidate += 1
        employee_id = f"EMP-{candidate}"

        user = User(
            employee_id=employee_id,
            email=normalized_email,
            hashed_password=get_password_hash(user_in.password),
            full_name=clean_name,
            job_title=user_in.job_title,
            phone=user_in.phone,
            role_id=role.id,
            role_name=role.name,
            department_id=user_in.department_id,
            is_active=True,
            is_verified=True,
        )
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        return user

    def update_user(self, user_id: int, user_in: UserUpdate) -> User:
        user = self.get_user_by_id(user_id)
        if user_in.full_name is not None:
            clean_name = user_in.full_name.strip()
            if not clean_name:
                raise ValidationError("Full name cannot be blank")
            user.full_name = clean_name
        if user_in.job_title is not None:
            user.job_title = user_in.job_title
        if user_in.phone is not None:
            user.phone = user_in.phone
        if user_in.department_id is not None:
            user.department_id = user_in.department_id
        if user_in.is_active is not None:
            user.is_active = user_in.is_active
        if user_in.role_name is not None:
            role_key = user_in.role_name.strip().upper()
            role = self.db.query(Role).filter(Role.name == role_key).first()
            if not role:
                raise ValidationError(f"Unknown role '{user_in.role_name}'")
            user.role_id = role.id
            user.role_name = role.name

        self.db.commit()
        self.db.refresh(user)
        return user
