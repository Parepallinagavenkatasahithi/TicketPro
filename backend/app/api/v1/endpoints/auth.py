from typing import Optional
from fastapi import APIRouter, Body, Depends, status, Request
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import get_db
from app.core.rate_limit import rate_limit_auth
from app.schemas.auth import (
    ChangePasswordRequest,
    LoginRequest,
    PasswordResetConfirm,
    PasswordResetRequest,
    RefreshTokenRequest,
    TokenResponse,
    UserRegister,
)
from app.schemas.user import UserOut
from app.services.auth_service import AuthService
from app.services.audit_service import AuditService
from app.security.rbac import get_current_user, oauth2_scheme
from app.models.user import User

router = APIRouter()


@router.post("/login", response_model=TokenResponse, dependencies=[Depends(rate_limit_auth)])
def login(login_data: LoginRequest, request: Request, db: Session = Depends(get_db)):
    auth_service = AuthService(db)
    user = auth_service.authenticate_user(login_data)
    access_token, refresh_token = auth_service.create_tokens_for_user(user)

    audit_service = AuditService(db)
    audit_service.log_event(
        action="USER_LOGIN",
        resource_type="USER",
        actor_id=user.id,
        resource_id=str(user.id),
        ip_address=request.client.host if request.client else None
    )

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        refresh_token=refresh_token,
        user=UserOut.model_validate(user)
    )


@router.post("/refresh", response_model=TokenResponse)
def refresh_token(refresh_data: RefreshTokenRequest, request: Request, db: Session = Depends(get_db)):
    auth_service = AuthService(db)
    user, access_token, new_refresh_token = auth_service.refresh_tokens(refresh_data.refresh_token)

    audit_service = AuditService(db)
    audit_service.log_event(
        action="USER_TOKEN_REFRESH",
        resource_type="USER",
        actor_id=user.id,
        resource_id=str(user.id),
        ip_address=request.client.host if request.client else None,
    )

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        refresh_token=new_refresh_token,
        user=UserOut.model_validate(user),
    )


@router.post(
    "/register",
    response_model=UserOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit_auth)],
)
def register(register_data: UserRegister, request: Request, db: Session = Depends(get_db)):
    auth_service = AuthService(db)
    user = auth_service.register_user(register_data)

    audit_service = AuditService(db)
    audit_service.log_event(
        action="USER_REGISTER",
        resource_type="USER",
        actor_id=user.id,
        resource_id=str(user.id),
        ip_address=request.client.host if request.client else None
    )

    return UserOut.model_validate(user)


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)


@router.post("/logout")
def logout(
    refresh_data: Optional[RefreshTokenRequest] = Body(default=None),
    token: str = Depends(oauth2_scheme),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    auth_service = AuthService(db)
    auth_service.revoke_token(token, expected_type="access")
    if refresh_data and refresh_data.refresh_token:
        auth_service.revoke_token(refresh_data.refresh_token, expected_type="refresh")

    audit_service = AuditService(db)
    audit_service.log_event(
        action="USER_LOGOUT",
        resource_type="USER",
        actor_id=current_user.id,
        resource_id=str(current_user.id),
    )
    return {"message": "Successfully logged out"}


@router.post("/change-password", status_code=status.HTTP_200_OK)
def change_password(
    payload: ChangePasswordRequest,
    token: str = Depends(oauth2_scheme),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    auth_service = AuthService(db)
    auth_service.change_password(current_user, payload.current_password, payload.new_password)
    auth_service.revoke_token(token, expected_type="access")
    AuditService(db).log_event(
        action="USER_PASSWORD_CHANGED",
        resource_type="USER",
        actor_id=current_user.id,
        resource_id=str(current_user.id),
    )
    return {"message": "Password updated successfully"}


@router.post("/password-reset/request", status_code=status.HTTP_200_OK, dependencies=[Depends(rate_limit_auth)])
def request_password_reset(payload: PasswordResetRequest, db: Session = Depends(get_db)):
    AuthService(db).request_password_reset(payload.email)
    return {"message": "If an active account matches that email, reset instructions have been issued."}


@router.post("/password-reset/confirm", status_code=status.HTTP_200_OK, dependencies=[Depends(rate_limit_auth)])
def confirm_password_reset(payload: PasswordResetConfirm, db: Session = Depends(get_db)):
    user = AuthService(db).confirm_password_reset(payload.token, payload.new_password)
    AuditService(db).log_event(
        action="USER_PASSWORD_RESET",
        resource_type="USER",
        actor_id=user.id,
        resource_id=str(user.id),
    )
    return {"message": "Password has been reset successfully"}
