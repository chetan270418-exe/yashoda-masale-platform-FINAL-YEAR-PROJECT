"""CORS origin parsing and login rate limiting.

Covers the two connection defects that only show up in a browser:

- ``CORS_ORIGINS`` written as a JSON list was read as a plain string, so the
  browser preflight was rejected with 400 and every request failed.
- The login limiter counted successful logins, so the sixth demo login inside a
  minute was blocked with 429.
"""

import pytest

from app.auth.dependencies import (
    login_ip_rate_limiter,
    login_rate_limiter,
    password_reset_rate_limiter,
)
from app.core.config import get_settings, parse_cors_origins
from app.core.errors import AppError
from tests.conftest import _make_user

# --- CORS origin parsing ---------------------------------------------------


def test_parse_cors_origins_accepts_a_json_list():
    assert parse_cors_origins('["http://localhost:3000"]') == ["http://localhost:3000"]


def test_parse_cors_origins_accepts_a_comma_separated_string():
    raw = "http://localhost:3000, http://127.0.0.1:3000"
    assert parse_cors_origins(raw) == ["http://localhost:3000", "http://127.0.0.1:3000"]


def test_parse_cors_origins_strips_quotes_and_trailing_slashes():
    raw = "[\"http://localhost:3000/\", 'http://127.0.0.1:3000']"
    assert parse_cors_origins(raw) == ["http://localhost:3000", "http://127.0.0.1:3000"]


def test_parse_cors_origins_handles_empty_values():
    assert parse_cors_origins("") == []
    assert parse_cors_origins("   ") == []


def test_parse_cors_origins_falls_back_when_the_json_is_broken():
    # A malformed list must not silently allow nothing, which would break
    # every browser request with a confusing 400.
    assert parse_cors_origins("[http://localhost:3000") == ["http://localhost:3000"]


def test_browser_preflight_is_accepted_for_a_configured_origin(client):
    response = client.options(
        "/api/v1/auth/login",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:3000"


# --- Login rate limiting ---------------------------------------------------


def _login(client, email: str, password: str):
    return client.post("/api/v1/auth/login", json={"email": email, "password": password})


def test_successful_logins_are_not_rate_limited(client, db):
    """Six demo logins in a minute must all work (the demo has six roles)."""
    for index in range(6):
        email = f"demo{index}@example.com"
        _make_user(db, email=email, password="securepass1")
        response = _login(client, email, "securepass1")
        assert response.status_code == 200, f"login {index} was blocked"


def test_repeated_failures_for_one_account_are_rate_limited(client, db):
    _make_user(db, email="target@example.com", password="securepass1")
    for _ in range(login_rate_limiter.max_requests):
        response = _login(client, "target@example.com", "wrong-password")
        assert response.status_code == 401
    blocked = _login(client, "target@example.com", "wrong-password")
    assert blocked.status_code == 429
    assert blocked.json()["code"] == "RATE_LIMIT_EXCEEDED"


def test_a_success_clears_the_failure_counter(client, db):
    """A correct password resets the counter, so a typo does not add up."""
    _make_user(db, email="retry@example.com", password="securepass1")
    for _ in range(3):
        _login(client, "retry@example.com", "wrong-password")
    assert _login(client, "retry@example.com", "securepass1").status_code == 200
    # The counter was cleared, so the full budget of failures is available again.
    for _ in range(login_rate_limiter.max_requests):
        response = _login(client, "retry@example.com", "wrong-password")
        assert response.status_code == 401


def test_failures_for_different_accounts_do_not_block_each_other(client, db):
    """One locked account must not lock out the rest of the team."""
    _make_user(db, email="locked@example.com", password="securepass1")
    _make_user(db, email="other@example.com", password="securepass1")
    for _ in range(login_rate_limiter.max_requests + 2):
        _login(client, "locked@example.com", "wrong-password")
    assert _login(client, "other@example.com", "securepass1").status_code == 200


def test_limiter_check_raises_before_the_limit_and_record_counts_failures():
    limiter = login_rate_limiter
    limiter.reset()
    key = "127.0.0.1|someone@example.com"
    limiter.check(key)
    limiter.record(key)
    with pytest.raises(AppError) as raised:
        for _ in range(limiter.max_requests):
            limiter.check(key)
            limiter.record(key)
    assert raised.value.status_code == 429
    limiter.clear(key)
    limiter.check(key)


def test_default_cors_and_rate_limit_settings_preserve_security_bounds():
    settings = get_settings()
    assert settings.login_rate_limit_max == 5
    assert settings.password_reset_rate_limit_max == 5
    origins = parse_cors_origins(settings.cors_origins)
    assert "http://localhost:3000" in origins
    assert "http://127.0.0.1:3000" in origins


def test_browser_preflight_is_accepted_for_127_loopback_origin(client):
    response = client.options(
        "/api/v1/auth/login",
        headers={
            "Origin": "http://127.0.0.1:3000",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://127.0.0.1:3000"


def test_password_reset_limiter_counts_every_request(client):
    password_reset_rate_limiter.reset()
    for _ in range(password_reset_rate_limiter.max_requests):
        res = client.post(
            "/api/v1/auth/password-reset/request",
            json={"email": "missing@example.com"},
        )
        assert res.status_code == 200
    blocked = client.post(
        "/api/v1/auth/password-reset/request",
        json={"email": "missing@example.com"},
    )
    assert blocked.status_code == 429
    assert blocked.json()["code"] == "RATE_LIMIT_EXCEEDED"


def test_password_spraying_across_emails_from_one_ip_is_bounded(client):
    """A single IP cannot try unlimited wrong passwords by rotating emails."""
    login_rate_limiter.reset()
    login_ip_rate_limiter.reset()
    for idx in range(login_ip_rate_limiter.max_requests):
        res = _login(client, f"spray{idx}@example.com", "wrong-password")
        assert res.status_code == 401
    blocked = _login(client, "spray-final@example.com", "wrong-password")
    assert blocked.status_code == 429
    assert blocked.json()["code"] == "RATE_LIMIT_EXCEEDED"
