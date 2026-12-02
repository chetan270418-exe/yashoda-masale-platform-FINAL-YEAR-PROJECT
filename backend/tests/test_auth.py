"""Auth module tests (T-021, T-022).

Covers:
- Consumer registration (B10)
- Login returns a JWT
- /auth/me with valid / missing token
- Staff creation by owner / non-owner
- Duplicate email rejection
- Public sign-up cannot choose a non-consumer role (B10)
"""

from app.audit.models import AuditLog
from app.auth.security import create_access_token
from tests.conftest import _make_user

# ── Consumer registration ─────────────────────────────────────────────────────


def test_register_consumer_creates_consumer(client):
    r = client.post(
        "/api/v1/auth/register",
        json={
            "email": "alice@example.com",
            "password": "securepass1",
            "full_name": "Alice A",
        },
    )
    assert r.status_code == 201
    body = r.json()
    assert body["email"] == "alice@example.com"
    assert body["role_name"] == "consumer"
    assert body["is_active"] is True


def test_register_duplicate_email_fails(client):
    payload = {
        "email": "dup@example.com",
        "password": "securepass1",
        "full_name": "Dup User",
    }
    r1 = client.post("/api/v1/auth/register", json=payload)
    assert r1.status_code == 201

    r2 = client.post("/api/v1/auth/register", json=payload)
    assert r2.status_code == 409
    assert r2.json()["code"] == "DUPLICATE_EMAIL"


def test_register_short_password_rejected(client):
    r = client.post(
        "/api/v1/auth/register",
        json={"email": "x@example.com", "password": "short", "full_name": "X"},
    )
    assert r.status_code == 422


def test_public_signup_cannot_choose_role(client):
    """B10: the register endpoint has no role_name field — it always creates a consumer.

    Even if someone somehow sends a role_name field, Pydantic ignores extra fields
    and the service forces the consumer role.
    """
    r = client.post(
        "/api/v1/auth/register",
        json={
            "email": "hacker@example.com",
            "password": "securepass1",
            "full_name": "Hacker",
            "role_name": "owner",  # extra field — must be ignored
        },
    )
    assert r.status_code == 201
    assert r.json()["role_name"] == "consumer"


# ── Login ─────────────────────────────────────────────────────────────────────


def test_login_returns_valid_jwt(client):
    # Register first
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "bob@example.com",
            "password": "securepass1",
            "full_name": "Bob B",
        },
    )
    r = client.post(
        "/api/v1/auth/login",
        json={"email": "bob@example.com", "password": "securepass1"},
    )
    assert r.status_code == 200
    body = r.json()
    assert "access_token" in body
    assert body["token_type"] == "bearer"
    assert body["expires_in"] > 0


def test_login_bad_password_returns_401(client):
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "carol@example.com",
            "password": "securepass1",
            "full_name": "Carol",
        },
    )
    r = client.post(
        "/api/v1/auth/login",
        json={"email": "carol@example.com", "password": "wrongpass123"},
    )
    assert r.status_code == 401
    assert r.json()["code"] == "BAD_CREDENTIALS"


# ── /auth/me ──────────────────────────────────────────────────────────────────


def test_me_returns_user_info_with_valid_token(client):
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "dave@example.com",
            "password": "securepass1",
            "full_name": "Dave D",
        },
    )
    login_r = client.post(
        "/api/v1/auth/login",
        json={"email": "dave@example.com", "password": "securepass1"},
    )
    token = login_r.json()["access_token"]

    r = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200
    assert r.json()["email"] == "dave@example.com"
    assert r.json()["role_name"] == "consumer"


def test_me_returns_401_without_token(client):
    r = client.get("/api/v1/auth/me")
    assert r.status_code == 401


def test_me_returns_401_with_invalid_token(client):
    r = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"})
    assert r.status_code == 401


# ── Staff creation ────────────────────────────────────────────────────────────


def test_staff_creation_by_owner_works(client, db):
    owner = _make_user(db, email="owner@test.com", password="ownerpass1", role_name="owner")
    token = create_access_token({"sub": str(owner.id), "role": "owner"})

    r = client.post(
        "/api/v1/auth/staff",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "email": "factory@test.com",
            "password": "staffpass1",
            "full_name": "Factory Manager",
            "role_name": "factory",
        },
    )
    assert r.status_code == 201
    assert r.json()["role_name"] == "factory"

    # Verify audit log was written (rules.md section 5, FR-AUTH-05)
    audit = db.query(AuditLog).filter_by(action="CREATE_STAFF_USER").first()
    assert audit is not None
    assert audit.actor_id == owner.id
    assert audit.entity == "users"
    assert audit.after["role"] == "factory"


def test_staff_creation_by_non_owner_returns_403(client, db):
    dealer = _make_user(db, email="dealer@test.com", password="dealerpass1", role_name="dealer")
    token = create_access_token({"sub": str(dealer.id), "role": "dealer"})

    r = client.post(
        "/api/v1/auth/staff",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "email": "sneaky@test.com",
            "password": "staffpass1",
            "full_name": "Sneaky",
            "role_name": "warehouse",
        },
    )
    assert r.status_code == 403


def test_staff_creation_with_consumer_role_rejected(client, db):
    """Owner cannot create a consumer via /staff — they must self-register (B10)."""
    owner = _make_user(db, email="owner2@test.com", password="ownerpass1", role_name="owner")
    token = create_access_token({"sub": str(owner.id), "role": "owner"})

    r = client.post(
        "/api/v1/auth/staff",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "email": "newconsumer@test.com",
            "password": "consumerpass1",
            "full_name": "Consumer Via Staff",
            "role_name": "consumer",
        },
    )
    assert r.status_code == 400
    assert r.json()["code"] == "INVALID_ROLE"


# ── Users listing ─────────────────────────────────────────────────────────────


def test_list_users_owner_only(client, db):
    owner = _make_user(db, email="listowner@test.com", password="ownerpass1", role_name="owner")
    token = create_access_token({"sub": str(owner.id), "role": "owner"})

    r = client.get("/api/v1/auth/users", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200
    assert isinstance(r.json(), list)
    assert len(r.json()) >= 1


def test_list_users_consumer_forbidden(client, db):
    consumer = _make_user(
        db, email="consumer_list@test.com", password="conspass1", role_name="consumer"
    )
    token = create_access_token({"sub": str(consumer.id), "role": "consumer"})

    r = client.get("/api/v1/auth/users", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 403


# ── Deactivated Account & Rate Limit Tests ────────────────────────────────────


def test_login_deactivated_user_rejected(client, db):
    user = _make_user(db, email="disabled@test.com", password="securepass1", role_name="consumer")
    user.is_active = False
    db.commit()

    r = client.post(
        "/api/v1/auth/login",
        json={"email": "disabled@test.com", "password": "securepass1"},
    )
    assert r.status_code == 403
    assert r.json()["code"] == "ACCOUNT_DISABLED"


def test_me_deactivated_user_rejected(client, db):
    user = _make_user(db, email="was_active@test.com", password="securepass1", role_name="consumer")
    token = create_access_token({"sub": str(user.id), "role": "consumer"})

    # User is deactivated after token issue
    user.is_active = False
    db.commit()

    r = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 403
    assert r.json()["code"] == "ACCOUNT_DISABLED"


def test_login_rate_limiting_enforced(client):
    """5 failed or repeated login attempts allowed per window; 6th triggers 429."""
    for _ in range(5):
        r = client.post(
            "/api/v1/auth/login",
            json={"email": "nobody@test.com", "password": "badpassword"},
        )
        assert r.status_code in (401, 200)

    # 6th attempt must be rate-limited with HTTP 429
    r6 = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@test.com", "password": "badpassword"},
    )
    assert r6.status_code == 429
    body = r6.json()
    assert body["code"] == "RATE_LIMIT_EXCEEDED"
    assert "retry_after_seconds" in body["details"]


def test_login_rate_limiting_cannot_be_bypassed_with_spoofed_forwarded_for(client):
    """Item 4: X-Forwarded-For spoofing is ignored when trust_proxy_headers=False."""
    # Send 5 attempts with different spoofed X-Forwarded-For IPs
    for i in range(5):
        r = client.post(
            "/api/v1/auth/login",
            headers={"X-Forwarded-For": f"198.51.100.{i}"},
            json={"email": "spoof@test.com", "password": "wrong"},
        )
        assert r.status_code == 401

    # 6th attempt with yet another spoofed IP must still be blocked
    r6 = client.post(
        "/api/v1/auth/login",
        headers={"X-Forwarded-For": "203.0.113.99"},
        json={"email": "spoof@test.com", "password": "wrong"},
    )
    assert r6.status_code == 429
    assert r6.json()["code"] == "RATE_LIMIT_EXCEEDED"


def test_owner_can_create_dealer_and_distributor_accounts(client, db):
    owner = _make_user(db, email="biz_owner@test.com", password="ownerpass1", role_name="owner")
    token = create_access_token({"sub": str(owner.id), "role": "owner"})

    # Create dealer
    r_dealer = client.post(
        "/api/v1/auth/staff",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "email": "retailer@test.com",
            "password": "dealerpass1",
            "full_name": "Spice Retailer",
            "role_name": "dealer",
        },
    )
    assert r_dealer.status_code == 201
    assert r_dealer.json()["role_name"] == "dealer"

    # Create distributor
    r_dist = client.post(
        "/api/v1/auth/staff",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "email": "wholesaler@test.com",
            "password": "distpass1",
            "full_name": "Regional Wholesaler",
            "role_name": "distributor",
        },
    )
    assert r_dist.status_code == 201
    assert r_dist.json()["role_name"] == "distributor"


# ── Account Management, Change Password & Password Reset ──────────────────────


def test_owner_can_update_user_access_with_guards_and_audit(client, db):
    owner = _make_user(db, email="adm_owner@test.com", role_name="owner")
    staff = _make_user(db, email="adm_staff@test.com", role_name="factory")
    consumer = _make_user(db, email="adm_cons@test.com", role_name="consumer")

    owner_h = {
        "Authorization": f"Bearer {create_access_token({'sub': str(owner.id), 'role': 'owner'})}"
    }
    staff_h = {
        "Authorization": f"Bearer {create_access_token({'sub': str(staff.id), 'role': 'factory'})}"
    }

    # Non-owner forbidden
    assert (
        client.patch(
            f"/api/v1/auth/users/{staff.id}",
            headers=staff_h,
            json={"is_active": False},
        ).status_code
        == 403
    )

    # Owner cannot deactivate or demote self
    self_deact = client.patch(
        f"/api/v1/auth/users/{owner.id}",
        headers=owner_h,
        json={"is_active": False},
    )
    assert self_deact.status_code == 400
    assert self_deact.json()["code"] == "CANNOT_MODIFY_SELF"

    self_demote = client.patch(
        f"/api/v1/auth/users/{owner.id}",
        headers=owner_h,
        json={"role_name": "warehouse"},
    )
    assert self_demote.status_code == 400
    assert self_demote.json()["code"] == "CANNOT_MODIFY_SELF"

    # B10: consumer cannot be promoted to staff; staff cannot be converted to consumer
    promo = client.patch(
        f"/api/v1/auth/users/{consumer.id}",
        headers=owner_h,
        json={"role_name": "warehouse"},
    )
    assert promo.status_code == 400
    assert promo.json()["code"] == "INVALID_ROLE_CHANGE"

    demote_to_cons = client.patch(
        f"/api/v1/auth/users/{staff.id}",
        headers=owner_h,
        json={"role_name": "consumer"},
    )
    assert demote_to_cons.status_code == 400
    assert demote_to_cons.json()["code"] == "INVALID_ROLE_CHANGE"

    # Valid update: staff role factory -> warehouse and deactivate
    ok = client.patch(
        f"/api/v1/auth/users/{staff.id}",
        headers=owner_h,
        json={"full_name": "Warehouse Lead", "role_name": "warehouse", "is_active": False},
    )
    assert ok.status_code == 200
    body = ok.json()
    assert body["full_name"] == "Warehouse Lead"
    assert body["role_name"] == "warehouse"
    assert body["is_active"] is False

    # Existing JWT immediately rejected
    assert client.get("/api/v1/auth/me", headers=staff_h).status_code == 403

    # Audited
    audit = db.query(AuditLog).filter_by(action="UPDATE_USER_ACCESS", entity_id=staff.id).first()
    assert audit is not None
    assert audit.before["role"] == "factory"
    assert audit.after["role"] == "warehouse"
    assert audit.after["is_active"] is False

    # All-null update is rejected without writing a no-op audit log
    before_count = (
        db.query(AuditLog).filter_by(action="UPDATE_USER_ACCESS", entity_id=staff.id).count()
    )
    noop = client.patch(
        f"/api/v1/auth/users/{staff.id}",
        headers=owner_h,
        json={"is_active": None},
    )
    assert noop.status_code == 400
    assert noop.json()["code"] == "NO_CHANGES_PROVIDED"
    assert (
        db.query(AuditLog).filter_by(action="UPDATE_USER_ACCESS", entity_id=staff.id).count()
        == before_count
    )

    # Self role update check handles uppercase/whitespace consistently
    self_same_case = client.patch(
        f"/api/v1/auth/users/{owner.id}",
        headers=owner_h,
        json={"role_name": " OWNER "},
    )
    assert self_same_case.status_code == 200
    self_diff_case = client.patch(
        f"/api/v1/auth/users/{owner.id}",
        headers=owner_h,
        json={"role_name": " FACTORY "},
    )
    assert self_diff_case.status_code == 400
    assert self_diff_case.json()["code"] == "CANNOT_MODIFY_SELF"


def test_change_password_and_single_use_password_reset_flow(client, db, monkeypatch):
    user = _make_user(db, email="pwd_user@test.com", password="OldPassword123", role_name="dealer")
    token = create_access_token({"sub": str(user.id), "role": "dealer"})
    headers = {"Authorization": f"Bearer {token}"}

    # Wrong current password rejected
    bad = client.post(
        "/api/v1/auth/change-password",
        headers=headers,
        json={"current_password": "WrongPassword", "new_password": "NewPassword123"},
    )
    assert bad.status_code == 400
    assert bad.json()["code"] == "INVALID_PASSWORD"

    # Same password rejected
    same = client.post(
        "/api/v1/auth/change-password",
        headers=headers,
        json={"current_password": "OldPassword123", "new_password": "OldPassword123"},
    )
    assert same.status_code == 400
    assert same.json()["code"] == "PASSWORD_UNCHANGED"

    # Valid change password
    ok = client.post(
        "/api/v1/auth/change-password",
        headers=headers,
        json={"current_password": "OldPassword123", "new_password": "NewPassword123"},
    )
    assert ok.status_code == 200

    # Login with old fails, new succeeds
    assert (
        client.post(
            "/api/v1/auth/login", json={"email": "pwd_user@test.com", "password": "OldPassword123"}
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/v1/auth/login", json={"email": "pwd_user@test.com", "password": "NewPassword123"}
        ).status_code
        == 200
    )

    # Password reset request for unknown email still returns 200 without token
    unk = client.post(
        "/api/v1/auth/password-reset/request",
        json={"email": "missing@test.com"},
    )
    assert unk.status_code == 200
    assert unk.json()["reset_token"] is None

    # Password reset request in local returns token
    req_resp = client.post(
        "/api/v1/auth/password-reset/request",
        json={"email": "pwd_user@test.com"},
    )
    assert req_resp.status_code == 200
    reset_token = req_resp.json()["reset_token"]
    assert reset_token is not None

    # Reset token CANNOT be used as Bearer access token
    assert (
        client.get(
            "/api/v1/auth/me", headers={"Authorization": f"Bearer {reset_token}"}
        ).status_code
        == 401
    )
    # Access token CANNOT be used as password reset token
    assert (
        client.post(
            "/api/v1/auth/password-reset/confirm",
            json={"token": token, "new_password": "AnotherPassword123"},
        ).status_code
        == 400
    )

    # Confirm reset succeeds
    conf = client.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": reset_token, "new_password": "ResetPassword123"},
    )
    assert conf.status_code == 200

    # Replaying the same reset token fails (single-use)
    replay = client.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": reset_token, "new_password": "ReplayPassword123"},
    )
    assert replay.status_code == 400
    assert replay.json()["code"] == "INVALID_RESET_TOKEN"

    # Login with reset password succeeds
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "pwd_user@test.com", "password": "ResetPassword123"},
        ).status_code
        == 200
    )

    # Audit log never contains raw passwords or reset tokens
    audits = db.query(AuditLog).filter(AuditLog.entity_id == user.id).all()
    assert len(audits) >= 3
    for row in audits:
        serialized = str(row.before) + str(row.after)
        assert "Password123" not in serialized
        assert reset_token not in serialized

    # Non-local environment hides reset_token from HTTP response
    from app.auth.dependencies import password_reset_rate_limiter
    from app.core.config import get_settings

    password_reset_rate_limiter.reset()
    monkeypatch.setattr(
        get_settings(),
        "environment",
        "staging",
    )
    non_local_resp = client.post(
        "/api/v1/auth/password-reset/request",
        json={"email": "pwd_user@test.com"},
    )
    assert non_local_resp.status_code == 200
    assert non_local_resp.json()["reset_token"] is None


def test_password_reset_rate_limiting_enforced(client):
    """Password reset endpoints enforce rate limiting (HTTP 429)."""
    for _ in range(5):
        r = client.post(
            "/api/v1/auth/password-reset/request",
            json={"email": "nobody@test.com"},
        )
        assert r.status_code == 200

    blocked = client.post(
        "/api/v1/auth/password-reset/request",
        json={"email": "nobody@test.com"},
    )
    assert blocked.status_code == 429
    assert blocked.json()["code"] == "RATE_LIMIT_EXCEEDED"
