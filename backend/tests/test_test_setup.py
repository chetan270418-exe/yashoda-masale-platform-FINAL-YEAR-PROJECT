"""Tests for database test-engine selection and CI workflow configuration."""

from pathlib import Path

import pytest
from sqlalchemy import create_engine as sa_create_engine
from sqlalchemy.exc import OperationalError

from tests import conftest as test_conftest

REPO_ROOT = Path(__file__).resolve().parents[2]


class _BrokenPgEngine:
    def connect(self):
        raise OperationalError("SELECT 1", {}, Exception("connection refused"))

    def dispose(self):
        return None


def _stub_pg_failure(monkeypatch: pytest.MonkeyPatch) -> None:
    def _fake_create_engine(url: str, **kwargs):
        if "postgresql" in url:
            return _BrokenPgEngine()
        return sa_create_engine(url, **kwargs)

    monkeypatch.setattr(test_conftest, "create_engine", _fake_create_engine)


def test_build_test_engine_fails_loudly_when_test_database_url_unreachable(
    monkeypatch: pytest.MonkeyPatch,
):
    _stub_pg_failure(monkeypatch)
    with pytest.raises(RuntimeError, match="refusing SQLite fallback"):
        test_conftest._build_test_engine(
            {"TEST_DATABASE_URL": "postgresql+psycopg://u:p@127.0.0.1:5432/down"}
        )


def test_build_test_engine_fails_loudly_when_ci_set_without_postgresql():
    with pytest.raises(RuntimeError, match="without a PostgreSQL URL"):
        test_conftest._build_test_engine({"CI": "true"})


def test_build_test_engine_fails_loudly_when_ci_postgresql_unreachable(
    monkeypatch: pytest.MonkeyPatch,
):
    _stub_pg_failure(monkeypatch)
    with pytest.raises(RuntimeError, match="refusing SQLite fallback"):
        test_conftest._build_test_engine(
            {
                "CI": "true",
                "DATABASE_URL": "postgresql+psycopg://u:p@127.0.0.1:5432/down",
            }
        )


def test_build_test_engine_allows_local_sqlite_fallback_when_unconfigured(
    monkeypatch: pytest.MonkeyPatch,
):
    _stub_pg_failure(monkeypatch)
    engine = test_conftest._build_test_engine({})
    try:
        assert engine.dialect.name == "sqlite"
    finally:
        engine.dispose()

    optional_pg_engine = test_conftest._build_test_engine(
        {
            "CI": "false",
            "DATABASE_URL": "postgresql+psycopg://u:p@127.0.0.1:5432/down",
        }
    )
    try:
        assert optional_pg_engine.dialect.name == "sqlite"
    finally:
        optional_pg_engine.dispose()


def test_ci_workflow_runs_backend_and_frontend_jobs():
    ci_path = REPO_ROOT / ".github" / "workflows" / "ci.yml"
    assert ci_path.is_file()
    content = ci_path.read_text(encoding="utf-8")
    for expected in (
        "backend:",
        "ruff check .",
        "black --check .",
        "pytest -v",
        "frontend:",
        "working-directory: frontend",
        "npm ci",
        "npx tsc --noEmit",
        "npm test",
        "npm run build",
    ):
        assert expected in content
