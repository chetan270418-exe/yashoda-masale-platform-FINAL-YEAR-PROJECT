"""Auth business logic — registration, login, staff creation."""

import hmac
import uuid

from sqlalchemy.orm import Session

from app.audit.service import log_action
from app.auth import repository as repo
from app.auth.models import User
from app.auth.schemas import (
    ChangePasswordRequest,
    LoginRequest,
    PasswordResetConfirm,
    StaffCreate,
    TokenResponse,
    UserAdminUpdate,
    UserCreate,
)
from app.auth.security import (
    create_access_token,
    create_password_reset_token,
    decode_password_reset_token,
    hash_password,
    password_fingerprint,
    verify_password,
)
from app.core.config import get_settings
from app.core.errors import AppError


def register_consumer(db: Session, data: UserCreate) -> User:
    """Self-registration for consumers only (B10).

    Raises AppError if the email is already taken or the consumer role
    is missing from the database.
    """
    if repo.get_user_by_email(db, data.email):
        raise AppError("DUPLICATE_EMAIL", "A user with this email already exists.", 409)

    consumer_role = repo.get_role_by_name(db, "consumer")
    if consumer_role is None:
        raise AppError("ROLE_MISSING", "Consumer role has not been seeded.", 500)

    user = repo.create_user(
        db,
        email=data.email,
        password_hash=hash_password(data.password),
        full_name=data.full_name,
        role_id=consumer_role.id,
    )
    db.commit()
    return user


def create_staff_user(db: Session, data: StaffCreate, created_by: User) -> User:
    """Owner creates a staff user with an explicit role.

    Only the owner role may call this. The chosen role must exist and
    must not be 'consumer' (consumers self-register via B10).
    """
    if created_by.role.name != "owner":
        raise AppError("FORBIDDEN", "Only the owner can create staff.", 403)

    if data.role_name == "consumer":
        raise AppError(
            "INVALID_ROLE",
            "Use the public registration endpoint for consumers.",
            400,
        )

    target_role = repo.get_role_by_name(db, data.role_name)
    if target_role is None:
        raise AppError("ROLE_NOT_FOUND", f"Role '{data.role_name}' does not exist.", 404)

    if repo.get_user_by_email(db, data.email):
        raise AppError("DUPLICATE_EMAIL", "A user with this email already exists.", 409)

    user = repo.create_user(
        db,
        email=data.email,
        password_hash=hash_password(data.password),
        full_name=data.full_name,
        role_id=target_role.id,
    )
    log_action(
        db,
        actor_id=created_by.id,
        action="CREATE_STAFF_USER",
        entity="users",
        entity_id=user.id,
        after={"email": user.email, "role": target_role.name, "full_name": user.full_name},
    )
    db.commit()
    return user


def authenticate(db: Session, email: str, password: str) -> User:
    """Verify credentials and return the user.

    Raises AppError on bad credentials or inactive account.
    """
    user = repo.get_user_by_email(db, email)
    if user is None or not verify_password(password, user.password_hash):
        raise AppError("BAD_CREDENTIALS", "Invalid email or password.", 401)
    if not user.is_active:
        raise AppError("ACCOUNT_DISABLED", "This account has been deactivated.", 403)
    return user


def login(db: Session, data: LoginRequest) -> TokenResponse:
    """Authenticate and return a JWT token response."""
    user = authenticate(db, data.email, data.password)
    settings = get_settings()
    token = create_access_token({"sub": str(user.id), "role": user.role.name})
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        expires_in=settings.access_token_expire_minutes * 60,
    )


def update_user_access(
    db: Session,
    user_id: uuid.UUID,
    data: UserAdminUpdate,
    actor: User,
) -> User:
    """Owner updates a user's full name, active status, or non-consumer role."""
    if actor.role.name != "owner":
        raise AppError("FORBIDDEN", "Only the owner can update user access.", 403)

    target = repo.get_user_by_id(db, user_id)
    if target is None:
        raise AppError("USER_NOT_FOUND", "User not found.", 404)

    updates = data.model_dump(exclude_unset=True)
    if not updates or all(value is None for value in updates.values()):
        raise AppError(
            "NO_CHANGES_PROVIDED",
            "Provide at least one field to update.",
            400,
        )

    if target.id == actor.id:
        if updates.get("is_active") is False:
            raise AppError("CANNOT_MODIFY_SELF", "You cannot deactivate your own account.", 400)
        if (
            updates.get("role_name") is not None
            and updates["role_name"].strip().lower() != actor.role.name.lower()
        ):
            raise AppError("CANNOT_MODIFY_SELF", "You cannot change your own role.", 400)

    before = {
        "full_name": target.full_name,
        "role": target.role.name,
        "is_active": target.is_active,
    }

    if "full_name" in updates and updates["full_name"] is not None:
        cleaned_name = updates["full_name"].strip()
        if not cleaned_name:
            raise AppError("INVALID_FULL_NAME", "Full name cannot be empty.", 400)
        target.full_name = cleaned_name

    if "role_name" in updates and updates["role_name"] is not None:
        requested_role = updates["role_name"].strip().lower()
        target_role = repo.get_role_by_name(db, requested_role)
        if target_role is None:
            raise AppError("ROLE_NOT_FOUND", f"Role '{requested_role}' does not exist.", 404)
        if target.role.name == "consumer" and target_role.name != "consumer":
            raise AppError(
                "INVALID_ROLE_CHANGE",
                "Consumer accounts cannot be promoted to staff/partner roles; "
                "create a dedicated account instead.",
                400,
            )
        if target.role.name != "consumer" and target_role.name == "consumer":
            raise AppError(
                "INVALID_ROLE_CHANGE",
                "Staff or partner accounts cannot be converted to consumer.",
                400,
            )
        target.role_id = target_role.id
        target.role = target_role

    if "is_active" in updates and updates["is_active"] is not None:
        target.is_active = updates["is_active"]

    after = {
        "full_name": target.full_name,
        "role": target.role.name,
        "is_active": target.is_active,
    }
    log_action(
        db,
        actor_id=actor.id,
        action="UPDATE_USER_ACCESS",
        entity="users",
        entity_id=target.id,
        before=before,
        after=after,
    )
    db.commit()
    db.refresh(target)
    return target


def change_password(db: Session, user: User, data: ChangePasswordRequest) -> None:
    """Change the authenticated user's password after verifying current password."""
    if not verify_password(data.current_password, user.password_hash):
        raise AppError("INVALID_PASSWORD", "Current password is incorrect.", 400)
    if data.current_password == data.new_password:
        raise AppError(
            "PASSWORD_UNCHANGED",
            "New password must differ from your current password.",
            400,
        )

    user.password_hash = hash_password(data.new_password)
    log_action(
        db,
        actor_id=user.id,
        action="CHANGE_PASSWORD",
        entity="users",
        entity_id=user.id,
        after={"password_changed": True},
    )
    db.commit()


def request_password_reset(db: Session, email: str) -> str | None:
    """Generate a single-use short-lived reset token for an active account.

    Only returns the raw reset token when ENVIRONMENT=local; non-local environments
    never disclose reset tokens in HTTP responses.
    """
    user = repo.get_user_by_email(db, email)
    if user is None or not user.is_active:
        return None

    token = create_password_reset_token(user.id, user.password_hash)
    log_action(
        db,
        actor_id=user.id,
        action="PASSWORD_RESET_REQUESTED",
        entity="users",
        entity_id=user.id,
        after={"requested": True},
    )
    db.commit()
    if get_settings().environment == "local":
        return token
    return None


def confirm_password_reset(db: Session, data: PasswordResetConfirm) -> None:
    """Validate single-use password reset token and update user password."""
    payload = decode_password_reset_token(data.token)
    if payload is None or "sub" not in payload or "pwd_fp" not in payload:
        raise AppError("INVALID_RESET_TOKEN", "Invalid or expired password reset token.", 400)

    try:
        user_id = uuid.UUID(str(payload["sub"]))
    except (ValueError, TypeError) as exc:
        raise AppError(
            "INVALID_RESET_TOKEN", "Invalid or expired password reset token.", 400
        ) from exc

    user = repo.get_user_by_id(db, user_id)
    if user is None:
        raise AppError("INVALID_RESET_TOKEN", "Invalid or expired password reset token.", 400)
    if not user.is_active:
        raise AppError("ACCOUNT_DISABLED", "This account has been deactivated.", 403)
    if not hmac.compare_digest(password_fingerprint(user.password_hash), str(payload["pwd_fp"])):
        raise AppError("INVALID_RESET_TOKEN", "Invalid or expired password reset token.", 400)

    user.password_hash = hash_password(data.new_password)
    log_action(
        db,
        actor_id=user.id,
        action="PASSWORD_RESET_COMPLETED",
        entity="users",
        entity_id=user.id,
        after={"password_reset": True},
    )
    db.commit()
