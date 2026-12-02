"""Tests for owner-only audit log read API (ui-pages.md #62)."""

from __future__ import annotations

import uuid

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.audit.service import log_action
from app.auth.security import create_access_token
from tests.conftest import _make_user


def _headers(user) -> dict[str, str]:
    token = create_access_token({"sub": str(user.id), "role": user.role.name})
    return {"Authorization": f"Bearer {token}"}


def test_audit_logs_require_owner(client: TestClient, db: Session) -> None:
    """Only owner may read /api/v1/audit-logs; anon -> 401, other roles -> 403."""
    assert client.get("/api/v1/audit-logs").status_code == 401

    for role in ("consumer", "dealer", "distributor", "factory", "warehouse"):
        user = _make_user(db, email=f"{role}-audit-{uuid.uuid4().hex[:6]}@t.com", role_name=role)
        resp = client.get("/api/v1/audit-logs", headers=_headers(user))
        assert resp.status_code == 403
        assert resp.json()["code"] == "FORBIDDEN"

    owner = _make_user(db, email=f"owner-audit-{uuid.uuid4().hex[:6]}@t.com", role_name="owner")
    resp = client.get("/api/v1/audit-logs", headers=_headers(owner))
    assert resp.status_code == 200
    assert "items" in resp.json()


def test_audit_logs_filters_pagination_and_actor_details(client: TestClient, db: Session) -> None:
    """Audit logs return newest first with filters, pagination, and actor metadata."""
    owner = _make_user(
        db,
        email="owner-auditor@test.com",
        full_name="Audit Owner",
        role_name="owner",
    )
    target_id = uuid.uuid4()
    log_action(
        db,
        actor_id=owner.id,
        action="UPDATE_PRICE",
        entity="price_list_items",
        entity_id=target_id,
        before={"price": "10.00"},
        after={"price": "12.00"},
    )
    log_action(
        db,
        actor_id=owner.id,
        action="STOCK_ADJUSTMENT",
        entity="inventory_balances",
        entity_id=uuid.uuid4(),
        before={"on_hand": "5"},
        after={"on_hand": "7"},
    )
    log_action(
        db,
        actor_id=None,
        action="SYSTEM_EVENT",
        entity="orders",
        entity_id=uuid.uuid4(),
    )
    db.commit()

    resp = client.get(
        f"/api/v1/audit-logs?entity=price_list_items&action=UPDATE_PRICE&entity_id={target_id}",
        headers=_headers(owner),
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["total"] == 1
    assert len(body["items"]) == 1
    entry = body["items"][0]
    assert entry["action"] == "UPDATE_PRICE"
    assert entry["actor_email"] == "owner-auditor@test.com"
    assert entry["actor_name"] == "Audit Owner"
    assert entry["before"] == {"price": "10.00"}
    assert entry["after"] == {"price": "12.00"}

    # Pagination
    page = client.get("/api/v1/audit-logs?limit=2&offset=1", headers=_headers(owner))
    assert page.status_code == 200
    page_body = page.json()
    assert page_body["total"] == 3
    assert len(page_body["items"]) == 2
