"""Auth HTTP endpoints under /api/v1/auth (rules.md section 6)."""

import uuid

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.auth import repository as repo
from app.auth import service
from app.auth.dependencies import (
    get_current_user,
    login_ip_rate_limiter,
    login_rate_limiter,
    password_reset_rate_limiter,
    require_owner,
)
from app.auth.models import User
from app.auth.schemas import (
    ChangePasswordRequest,
    LoginRequest,
    PasswordResetConfirm,
    PasswordResetRequest,
    PasswordResetRequestResponse,
    StaffCreate,
    StatusMessageResponse,
    TokenResponse,
    UserAdminUpdate,
    UserCreate,
    UserRead,
)
from app.core.db import get_db
from app.core.errors import AppError

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


def _user_to_read(user: User) -> UserRead:
    return UserRead(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role_name=user.role.name,
        is_active=user.is_active,
        created_at=user.created_at,
    )


@router.post("/register", response_model=UserRead, status_code=201)
def register(body: UserCreate, db: Session = Depends(get_db)) -> UserRead:
    """Consumer self-registration (B10: always Consumer)."""
    user = service.register_consumer(db, body)
    return _user_to_read(user)


@router.post("/login", response_model=TokenResponse)
def login(body: LoginRequest, request: Request, db: Session = Depends(get_db)) -> TokenResponse:
    """Authenticate and receive a JWT. Protected by rate limiting."""
    # Only failed attempts count towards the rate limit, keyed by client IP
    # plus email so switching demo accounts or sharing an IP is never blocked,
    # with a higher per-IP failure cap to stop password spraying across emails.
    ip_key = login_ip_rate_limiter.client_key(request)
    key = login_rate_limiter.client_key(request, body.email)
    login_ip_rate_limiter.check(ip_key)
    login_rate_limiter.check(key)
    try:
        result = service.login(db, body)
    except AppError:
        login_rate_limiter.record(key)
        login_ip_rate_limiter.record(ip_key)
        raise
    login_rate_limiter.clear(key)
    return result


@router.get("/me", response_model=UserRead)
def me(user: User = Depends(get_current_user)) -> UserRead:
    """Return the authenticated user's profile."""
    return _user_to_read(user)


@router.post("/staff", response_model=UserRead, status_code=201)
def create_staff(
    body: StaffCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_owner),
) -> UserRead:
    """Owner creates staff, dealer or distributor accounts."""
    new_user = service.create_staff_user(db, body, user)
    return _user_to_read(new_user)


@router.get("/users", response_model=list[UserRead])
def list_users(
    db: Session = Depends(get_db),
    _user: User = Depends(require_owner),
) -> list[UserRead]:
    """List all users (owner only)."""
    users = repo.get_all_users(db)
    return [_user_to_read(u) for u in users]


@router.patch("/users/{user_id}", response_model=UserRead)
def update_user(
    user_id: uuid.UUID,
    body: UserAdminUpdate,
    db: Session = Depends(get_db),
    owner: User = Depends(require_owner),
) -> UserRead:
    """Owner updates user access status, name, or non-consumer role."""
    updated = service.update_user_access(db, user_id=user_id, data=body, actor=owner)
    return _user_to_read(updated)


@router.post("/change-password", response_model=StatusMessageResponse, status_code=200)
def change_password(
    body: ChangePasswordRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> StatusMessageResponse:
    """Change password for the currently authenticated user."""
    service.change_password(db, user=user, data=body)
    return StatusMessageResponse(message="Password updated successfully.")


@router.post(
    "/password-reset/request",
    response_model=PasswordResetRequestResponse,
    dependencies=[Depends(password_reset_rate_limiter)],
)
def request_password_reset(
    body: PasswordResetRequest,
    db: Session = Depends(get_db),
) -> PasswordResetRequestResponse:
    """Issue a short-lived signed reset token (returned in local environment only)."""
    token = service.request_password_reset(db, body.email)
    return PasswordResetRequestResponse(
        message="If an active account exists for that email, a reset token has been generated.",
        reset_token=token,
    )


@router.post(
    "/password-reset/confirm",
    response_model=StatusMessageResponse,
    status_code=200,
    dependencies=[Depends(password_reset_rate_limiter)],
)
def confirm_password_reset(
    body: PasswordResetConfirm,
    db: Session = Depends(get_db),
) -> StatusMessageResponse:
    """Confirm a single-use password reset token and set a new password."""
    service.confirm_password_reset(db, body)
    return StatusMessageResponse(message="Password has been reset successfully.")
