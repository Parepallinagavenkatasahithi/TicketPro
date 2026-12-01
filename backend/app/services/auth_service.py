from datetime import datetime, timezone
from typing import Tuple
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.models.user import User, Role
from app.schemas.auth import LoginRequest, UserRegister
from app.core.security import (
    verify_password,
    get_password_hash,
    create_access_token,
    create_refresh_token,
    decode_token,
)
from app.core.exceptions import AuthenticationError, ValidationError


class AuthService:
    def __init__(self, db: Session):
        self.db = db

    def authenticate_user(self, login_data: LoginRequest) -> User:
        normalized_email = login_data.email.strip().lower()
        user = self.db.query(User).filter(func.lower(User.email) == normalized_email).first()
        if not user:
            raise AuthenticationError("Invalid email or password")
        if not verify_password(login_data.password, user.hashed_password):
            raise AuthenticationError("Invalid email or password")
        if not user.is_active:
            raise AuthenticationError("User account is deactivated")
        user.last_login_at = datetime.now(timezone.utc)
        self.db.commit()
        self.db.refresh(user)
        return user

    def _next_employee_id(self) -> str:
        max_id = self.db.query(func.max(User.id)).scalar() or 0
        candidate = 1000 + max_id + 1
        while self.db.query(User).filter(User.employee_id == f"EMP-{candidate}").first():
            candidate += 1
        return f"EMP-{candidate}"

    def register_user(self, register_data: UserRegister) -> User:
        normalized_email = register_data.email.strip().lower()
        existing = self.db.query(User).filter(func.lower(User.email) == normalized_email).first()
        if existing:
            raise ValidationError("An account with this email already exists")

        employee_id = self._next_employee_id()

        role = self.db.query(Role).filter(Role.name == "EMPLOYEE").first()
        role_id = role.id if role else 1

        hashed_pwd = get_password_hash(register_data.password)
        new_user = User(
            employee_id=employee_id,
            email=normalized_email,
            hashed_password=hashed_pwd,
            full_name=register_data.full_name.strip(),
            job_title=register_data.job_title,
            phone=register_data.phone,
            role_id=role_id,
            role_name="EMPLOYEE",
            department_id=register_data.department_id,
            is_active=True,
            is_verified=True
        )

        self.db.add(new_user)
        self.db.commit()
        self.db.refresh(new_user)
        return new_user

    def refresh_tokens(self, refresh_token: str) -> Tuple[User, str, str]:
        payload = decode_token(refresh_token, expected_type="refresh")
        if not payload:
            raise AuthenticationError("Invalid or expired refresh token")

        raw_user_id = payload.get("sub")
        try:
            user_id = int(raw_user_id)
        except (TypeError, ValueError):
            raise AuthenticationError("Invalid refresh token subject")

        user = self.db.query(User).filter(User.id == user_id).first()
        if not user or not user.is_active:
            raise AuthenticationError("User account is unavailable")

        access_token, new_refresh_token = self.create_tokens_for_user(user)
        return user, access_token, new_refresh_token

    def create_tokens_for_user(self, user: User) -> Tuple[str, str]:
        extra_claims = {
            "role": user.role_name,
            "email": user.email,
            "name": user.full_name
        }
        access_token = create_access_token(user.id, extra_claims=extra_claims)
        refresh_token = create_refresh_token(user.id)
        return access_token, refresh_token
