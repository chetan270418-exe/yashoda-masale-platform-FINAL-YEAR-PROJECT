"""Password hashing (direct bcrypt) and JWT helpers (PyJWT, HS256).

Rules: security rules in rules.md section 4.
"""

import hashlib
import uuid
from datetime import UTC, datetime, timedelta

import bcrypt
import jwt

from app.core.config import get_settings


def hash_password(plain: str) -> str:
    """Return a bcrypt hash of *plain*."""
    return bcrypt.hashpw(plain.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    """Return True when *plain* matches *hashed*."""
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def create_access_token(data: dict, expires_delta: timedelta | None = None) -> str:
    """Create a signed HS256 JWT containing *data* using PyJWT."""
    settings = get_settings()
    to_encode = data.copy()
    expire = datetime.now(UTC) + (
        expires_delta or timedelta(minutes=settings.access_token_expire_minutes)
    )
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.jwt_secret, algorithm="HS256")


def decode_access_token(token: str) -> dict | None:
    """Decode a JWT using PyJWT. Returns the payload dict or None if invalid/expired."""
    try:
        payload = jwt.decode(token, get_settings().jwt_secret, algorithms=["HS256"])
        if payload.get("purpose") not in (None, "access"):
            return None
        return payload
    except jwt.PyJWTError:
        return None


def _password_reset_signing_key() -> str:
    settings = get_settings()
    return hashlib.sha256(f"{settings.jwt_secret}:password-reset".encode()).hexdigest()


def password_fingerprint(password_hash: str) -> str:
    """Short fingerprint of the current password hash so reset tokens are single-use."""
    return hashlib.sha256(password_hash.encode("utf-8")).hexdigest()[:16]


def create_password_reset_token(
    user_id: uuid.UUID,
    password_hash: str,
    expires_minutes: int = 15,
) -> str:
    """Create a short-lived, single-use signed token restricted to password reset."""
    expire = datetime.now(UTC) + timedelta(minutes=expires_minutes)
    payload = {
        "sub": str(user_id),
        "purpose": "password_reset",
        "pwd_fp": password_fingerprint(password_hash),
        "exp": expire,
    }
    return jwt.encode(payload, _password_reset_signing_key(), algorithm="HS256")


def decode_password_reset_token(token: str) -> dict | None:
    """Decode and validate a password reset token; returns None if invalid/expired."""
    try:
        payload = jwt.decode(token, _password_reset_signing_key(), algorithms=["HS256"])
        if payload.get("purpose") != "password_reset":
            return None
        return payload
    except jwt.PyJWTError:
        return None
