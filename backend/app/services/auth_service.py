import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.models.password_reset import PasswordResetToken
from app.models.token import RevokedToken
from app.models.user import User, Role
from app.schemas.auth import LoginRequest, UserRegister
from app.core.security import (
    verify_and_update_password,
    get_password_hash,
    create_access_token,
    create_refresh_token,
    decode_token,
)
from app.core.exceptions import AuthenticationError, ValidationError


MAX_FAILED_LOGIN_ATTEMPTS = 5
ACCOUNT_LOCKOUT_MINUTES = 15


class AuthService:
    def __init__(self, db: Session):
        self.db = db

    def authenticate_user(self, login_data: LoginRequest) -> User:
        normalized_email = login_data.email.strip().lower()
        user = self.db.query(User).filter(func.lower(User.email) == normalized_email).first()
        if not user:
            raise AuthenticationError("Invalid email or password")

        now = datetime.now(timezone.utc)
        if user.locked_until is not None:
            locked_until = (
                user.locked_until.replace(tzinfo=timezone.utc)
                if user.locked_until.tzinfo is None
                else user.locked_until
            )
            if locked_until > now:
                raise AuthenticationError("Account temporarily locked due to repeated failed login attempts")
            user.locked_until = None
            user.failed_login_attempts = 0

        verified, upgraded_hash = verify_and_update_password(login_data.password, user.hashed_password)
        if not verified:
            user.failed_login_attempts = (user.failed_login_attempts or 0) + 1
            if user.failed_login_attempts >= MAX_FAILED_LOGIN_ATTEMPTS:
                user.locked_until = now + timedelta(minutes=ACCOUNT_LOCKOUT_MINUTES)
            self.db.commit()
            raise AuthenticationError("Invalid email or password")

        if not user.is_active:
            raise AuthenticationError("User account is deactivated")

        if upgraded_hash:
            user.hashed_password = upgraded_hash

        user.failed_login_attempts = 0
        user.locked_until = None
        user.last_login_at = now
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

    def is_token_revoked(self, jti: Optional[str]) -> bool:
        if not jti:
            return False
        return self.db.query(RevokedToken.id).filter(RevokedToken.jti == jti).first() is not None

    def revoke_token(self, token: str, expected_type: Optional[str] = None) -> bool:
        payload = decode_token(token, expected_type=expected_type)
        if not payload:
            return False
        jti = payload.get("jti")
        if not jti or self.is_token_revoked(jti):
            return False
        exp_ts = payload.get("exp")
        expires_at = (
            datetime.fromtimestamp(exp_ts, tz=timezone.utc)
            if isinstance(exp_ts, (int, float))
            else datetime.now(timezone.utc)
        )
        raw_sub = payload.get("sub")
        try:
            user_id = int(raw_sub) if raw_sub is not None else None
        except (TypeError, ValueError):
            user_id = None

        now = datetime.now(timezone.utc)
        self.db.query(RevokedToken).filter(RevokedToken.expires_at < now).delete(synchronize_session=False)
        self.db.add(
            RevokedToken(
                jti=jti,
                token_type=str(payload.get("type") or "access"),
                user_id=user_id,
                expires_at=expires_at,
                revoked_at=now,
            )
        )
        self.db.commit()
        return True

    def refresh_tokens(self, refresh_token: str) -> Tuple[User, str, str]:
        payload = decode_token(refresh_token, expected_type="refresh")
        if not payload:
            raise AuthenticationError("Invalid or expired refresh token")

        jti = payload.get("jti")
        if self.is_token_revoked(jti):
            raise AuthenticationError("Refresh token has been revoked")

        raw_user_id = payload.get("sub")
        try:
            user_id = int(raw_user_id)
        except (TypeError, ValueError):
            raise AuthenticationError("Invalid refresh token subject")

        user = self.db.query(User).filter(User.id == user_id).first()
        if not user or not user.is_active:
            raise AuthenticationError("User account is unavailable")

        self.revoke_token(refresh_token, expected_type="refresh")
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

    def change_password(self, user: User, current_password: str, new_password: str) -> None:
        verified, _ = verify_and_update_password(current_password, user.hashed_password)
        if not verified:
            raise AuthenticationError("Current password is incorrect")
        if current_password == new_password:
            raise ValidationError("New password must differ from current password")
        user.hashed_password = get_password_hash(new_password)
        user.failed_login_attempts = 0
        user.locked_until = None
        self.db.commit()

    def request_password_reset(self, email: str, ttl_minutes: int = 30) -> Optional[str]:
        normalized_email = email.strip().lower()
        user = self.db.query(User).filter(func.lower(User.email) == normalized_email).first()
        if not user or not user.is_active:
            return None
        raw_token = secrets.token_urlsafe(32)
        token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
        now = datetime.now(timezone.utc)
        self.db.add(
            PasswordResetToken(
                user_id=user.id,
                token_hash=token_hash,
                expires_at=now + timedelta(minutes=ttl_minutes),
                created_at=now,
            )
        )
        self.db.commit()
        return raw_token

    def confirm_password_reset(self, token: str, new_password: str) -> User:
        token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
        reset_record = (
            self.db.query(PasswordResetToken)
            .filter(PasswordResetToken.token_hash == token_hash)
            .first()
        )
        if not reset_record or reset_record.used_at is not None:
            raise AuthenticationError("Invalid or already used password reset token")

        now = datetime.now(timezone.utc)
        expires_at = (
            reset_record.expires_at.replace(tzinfo=timezone.utc)
            if reset_record.expires_at.tzinfo is None
            else reset_record.expires_at
        )
        if expires_at < now:
            raise AuthenticationError("Password reset token has expired")

        user = self.db.query(User).filter(User.id == reset_record.user_id).first()
        if not user or not user.is_active:
            raise AuthenticationError("User account is unavailable")

        user.hashed_password = get_password_hash(new_password)
        user.failed_login_attempts = 0
        user.locked_until = None
        reset_record.used_at = now
        self.db.commit()
        return user
