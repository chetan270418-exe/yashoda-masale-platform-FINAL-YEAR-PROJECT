"""Test fixtures: supports PostgreSQL in CI / Docker, with in-memory SQLite fallback."""

import os
import uuid
from collections.abc import Mapping

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import NullPool, StaticPool

from app.ai.router import ai_agent_rate_limiter, ai_chat_rate_limiter
from app.auth.dependencies import (
    login_ip_rate_limiter,
    login_rate_limiter,
    password_reset_rate_limiter,
)
from app.auth.models import Role, User
from app.auth.security import hash_password
from app.catalog.models import PriceList
from app.core.db import Base, get_db
from app.main import app
from app.production.router import coa_rate_limiter
from app.traceability.recall_router import recall_ai_rate_limiter

ROLE_NAMES = [
    "owner",
    "factory",
    "warehouse",
    "distributor",
    "dealer",
    "consumer",
]


def _is_truthy_env(value: str | None) -> bool:
    return (value or "").strip().lower() in {"1", "true", "yes", "on"}


def _build_test_engine(environ: Mapping[str, str] | None = None):
    """Use PostgreSQL if configured; fail loudly when CI or TEST_DATABASE_URL requires it."""
    env = os.environ if environ is None else environ
    test_db_url = env.get("TEST_DATABASE_URL", "").strip()
    db_url = env.get("DATABASE_URL", "").strip()
    pg_url = test_db_url or db_url
    require_pg = (
        bool(test_db_url)
        or _is_truthy_env(env.get("CI"))
        or _is_truthy_env(env.get("GITHUB_ACTIONS"))
    )

    if "postgresql" in pg_url:
        pg_engine = None
        try:
            pg_engine = create_engine(pg_url, poolclass=NullPool)
            with pg_engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return pg_engine
        except Exception as exc:
            if pg_engine is not None:
                pg_engine.dispose()
            if require_pg:
                raise RuntimeError(
                    "PostgreSQL test database is unreachable while CI or "
                    "TEST_DATABASE_URL is set; refusing SQLite fallback."
                ) from exc
    elif require_pg:
        raise RuntimeError(
            "CI or TEST_DATABASE_URL is set without a PostgreSQL URL; " "refusing SQLite fallback."
        )

    sqlite_engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(sqlite_engine, "connect")
    def _set_sqlite_pragma(dbapi_conn, _record):
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    return sqlite_engine


_engine = _build_test_engine()
_TestSession = sessionmaker(bind=_engine, expire_on_commit=False)


@pytest.fixture(autouse=True)
def _setup_db():
    """Create all tables before each test and drop them afterwards."""
    login_rate_limiter.reset()
    login_ip_rate_limiter.reset()
    password_reset_rate_limiter.reset()
    ai_chat_rate_limiter.reset()
    ai_agent_rate_limiter.reset()
    coa_rate_limiter.reset()
    recall_ai_rate_limiter.reset()
    Base.metadata.create_all(bind=_engine)

    # Seed canonical 6 roles and 3 price lists
    session = _TestSession()
    for name in ROLE_NAMES:
        session.add(Role(name=name))
    for name in ["MRP", "DEALER", "DISTRIBUTOR"]:
        session.add(PriceList(name=name))
    session.commit()
    session.close()

    yield

    Base.metadata.drop_all(bind=_engine)


def _override_get_db():
    session = _TestSession()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def db() -> Session:
    """Provide a DB session for direct repository/service calls in tests."""
    session = _TestSession()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def client():
    """FastAPI TestClient wired to the test DB."""
    app.dependency_overrides[get_db] = _override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()


def _make_user(
    db: Session,
    *,
    email: str = "test@example.com",
    password: str = "testpass123",
    full_name: str = "Test User",
    role_name: str = "consumer",
) -> User:
    """Helper: create a user directly in the DB for test setup."""
    from app.auth.repository import get_role_by_name

    role = get_role_by_name(db, role_name)
    assert role is not None, f"Role '{role_name}' not found. Did you seed?"
    user = User(
        id=uuid.uuid4(),
        email=email,
        password_hash=hash_password(password),
        full_name=full_name,
        role_id=role.id,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user
