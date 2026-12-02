"""Endpoint integration tests for AI router (RAG, Agent, Draft Approval, Forecasts, Audits)."""

import uuid
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.models import OrderDraft
from app.catalog.models import Category, Product, ProductVariant
from app.inventory.models import Order
from tests.conftest import _make_user


@pytest.fixture
def auth_headers(client: TestClient, db: Session):
    def _headers(role_name: str) -> dict[str, str]:
        email = f"user-{role_name}-{uuid.uuid4().hex[:6]}@example.com"
        _make_user(db, email=email, role_name=role_name, password="TestPassword123!")
        login_resp = client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": "TestPassword123!"},
        )
        assert login_resp.status_code == 200
        token = login_resp.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}

    return _headers


def test_public_chat_rag_endpoint(client: TestClient):
    """POST /api/v1/ai/chat returns answer and sources."""
    resp = client.post(
        "/api/v1/ai/chat",
        json={"query": "What is the curcumin percentage in Yashoda Turmeric?"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "answer" in data
    assert len(data["sources"]) > 0


def test_agent_query_endpoint(client: TestClient, auth_headers):
    """POST /api/v1/ai/agent/query executes tools for authenticated users."""
    headers = auth_headers("dealer")
    resp = client.post(
        "/api/v1/ai/agent/query",
        json={"prompt": "Can you check stock of our turmeric powders?"},
        headers=headers,
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["tool_used"] == "check_stock"
    assert "stock" in data["result"]


def test_draft_approval_lifecycle_creates_order(client: TestClient, auth_headers, db: Session):
    """POST /api/v1/ai/drafts/{id}/approve approves draft and creates real order (Rule 62)."""
    dealer_headers = auth_headers("dealer")

    # Create variant
    cat = Category(name=f"Cat-{uuid.uuid4().hex[:6]}")
    db.add(cat)
    db.flush()
    prod = Product(name="Mirchi", category_id=cat.id)
    db.add(prod)
    db.flush()
    var = ProductVariant(product_id=prod.id, sku=f"SKU-{uuid.uuid4().hex[:6]}", pack_size_g=500)
    db.add(var)
    db.commit()

    # Get user
    me_resp = client.get("/api/v1/auth/me", headers=dealer_headers)
    dealer_id = uuid.UUID(me_resp.json()["id"])

    # Create order draft
    draft = OrderDraft(
        customer_id=dealer_id,
        items=[{"variant_id": str(var.id), "sku": var.sku, "quantity": 10.0, "unit_price": 150.0}],
        total_estimated=Decimal("1500.00"),
        status="draft",
    )
    db.add(draft)
    db.commit()

    # Approve draft
    appr_resp = client.post(f"/api/v1/ai/drafts/{draft.id}/approve", headers=dealer_headers)
    assert appr_resp.status_code == 200
    res_data = appr_resp.json()
    assert res_data["status"] == "approved"
    assert res_data["order_id"] is not None

    # Check order table
    order_id = uuid.UUID(res_data["order_id"])
    created_order = db.scalar(select(Order).where(Order.id == order_id))
    assert created_order is not None
    assert created_order.status == "pending"


def test_forecasts_and_reorder_recommendations_rbac(client: TestClient, auth_headers):
    """GET /api/v1/ai/forecasts & /recommendations/reorder allowed for staff, denied for dealer."""
    owner_headers = auth_headers("owner")
    dealer_headers = auth_headers("dealer")

    # Owner access allowed
    fc_resp = client.get("/api/v1/ai/forecasts", headers=owner_headers)
    assert fc_resp.status_code == 200
    fc_items = fc_resp.json()
    assert len(fc_items) > 0
    assert all(item["mase"] is not None for item in fc_items)

    reorder_resp = client.get("/api/v1/ai/recommendations/reorder", headers=owner_headers)
    assert reorder_resp.status_code == 200

    # Dealer access forbidden
    assert client.get("/api/v1/ai/forecasts", headers=dealer_headers).status_code == 403
    assert (
        client.get("/api/v1/ai/recommendations/reorder", headers=dealer_headers).status_code == 403
    )


def test_tool_runs_audit_endpoint_owner_only(client: TestClient, auth_headers):
    """GET /api/v1/ai/tool-runs accessible only to owner."""
    owner_headers = auth_headers("owner")
    dealer_headers = auth_headers("dealer")

    assert client.get("/api/v1/ai/tool-runs", headers=owner_headers).status_code == 200
    assert client.get("/api/v1/ai/tool-runs", headers=dealer_headers).status_code == 403


def test_forecast_series_and_variant_filter(client: TestClient, auth_headers, db: Session):
    """GET /api/v1/ai/forecasts?variant_id=... and /forecasts/series return valid MASE & series."""
    owner_headers = auth_headers("owner")
    dealer_headers = auth_headers("dealer")

    cat = Category(name=f"Cat-Series-{uuid.uuid4().hex[:6]}")
    db.add(cat)
    db.flush()
    prod = Product(name="Series Spice", category_id=cat.id)
    db.add(prod)
    db.flush()
    var = ProductVariant(product_id=prod.id, sku="SER-250G", pack_size_g=250)
    db.add(var)
    db.commit()

    fc_var = client.get(f"/api/v1/ai/forecasts?variant_id={var.id}", headers=owner_headers)
    assert fc_var.status_code == 200
    assert len(fc_var.json()) == 3
    assert all(row["mase"] is not None for row in fc_var.json())

    series_resp = client.get(
        f"/api/v1/ai/forecasts/series?variant_id={var.id}", headers=owner_headers
    )
    assert series_resp.status_code == 200
    series_body = series_resp.json()
    assert series_body["sku"] == "SER-250G"
    assert series_body["is_synthetic"] is True
    assert series_body["recommended_model"] == "seasonal_naive"
    assert len(series_body["series"]) == 24
    assert any(pt["predictions"] for pt in series_body["series"])

    assert (
        client.get(
            f"/api/v1/ai/forecasts/series?variant_id={var.id}", headers=dealer_headers
        ).status_code
        == 403
    )
    assert (
        client.get(
            f"/api/v1/ai/forecasts/series?variant_id={uuid.uuid4()}", headers=owner_headers
        ).status_code
        == 404
    )


def test_expiry_risk_endpoint_and_reorder_b2_and_forecast_source(
    client: TestClient, auth_headers, db: Session
):
    """Verify B2 exclusion on reorder, real forecast resolution, and expiry-risk endpoint."""
    from datetime import date, timedelta

    from app.ai.models import SalesForecast
    from app.inventory.models import InventoryBalance, ProductionBatch, Warehouse

    owner_headers = auth_headers("owner")
    dealer_headers = auth_headers("dealer")

    active_wh = Warehouse(
        code=f"WH-ACT-{uuid.uuid4().hex[:6]}", name="Active Depot", is_primary=True, is_active=True
    )
    inactive_wh = Warehouse(
        code=f"WH-INA-{uuid.uuid4().hex[:6]}", name="Closed Depot", is_active=False
    )
    cat = Category(name=f"Cat-Rec-{uuid.uuid4().hex[:6]}")
    db.add_all([active_wh, inactive_wh, cat])
    db.flush()

    prod = Product(name="Expiry Risk Spice", category_id=cat.id)
    db.add(prod)
    db.flush()
    var = ProductVariant(product_id=prod.id, sku="ER-100G", pack_size_g=100)
    db.add(var)
    db.flush()

    # Stored forecast = 300.0 (NOT hardcoded 500.0)
    db.add(
        SalesForecast(
            variant_id=var.id,
            period="2026-10",
            model="seasonal_naive",
            predicted_quantity=Decimal("300.000"),
        )
    )

    today = date.today()
    # Expired released batch: excluded from reorder stock, CRITICAL_EXPIRED in risk
    b_expired = ProductionBatch(
        variant_id=var.id,
        batch_code=f"EXP-{uuid.uuid4().hex[:6]}",
        expiry_date=today - timedelta(days=2),
        status="released",
    )
    # Valid released batch in active warehouse (10 units)
    b_valid = ProductionBatch(
        variant_id=var.id,
        batch_code=f"VAL-{uuid.uuid4().hex[:6]}",
        expiry_date=today + timedelta(days=20),
        status="released",
    )
    # Valid released batch in INACTIVE warehouse (500 units - must be EXCLUDED)
    b_inactive_wh = ProductionBatch(
        variant_id=var.id,
        batch_code=f"IWH-{uuid.uuid4().hex[:6]}",
        expiry_date=today + timedelta(days=25),
        status="released",
    )
    # Held batch (must be EXCLUDED from both)
    b_held = ProductionBatch(
        variant_id=var.id,
        batch_code=f"HLD-{uuid.uuid4().hex[:6]}",
        expiry_date=today + timedelta(days=15),
        status="on_hold",
    )
    db.add_all([b_expired, b_valid, b_inactive_wh, b_held])
    db.flush()

    db.add_all(
        [
            InventoryBalance(
                warehouse_id=active_wh.id,
                batch_id=b_expired.id,
                on_hand=Decimal("40.000"),
                reserved=Decimal("0"),
            ),
            InventoryBalance(
                warehouse_id=active_wh.id,
                batch_id=b_valid.id,
                on_hand=Decimal("10.000"),
                reserved=Decimal("0"),
            ),
            InventoryBalance(
                warehouse_id=inactive_wh.id,
                batch_id=b_inactive_wh.id,
                on_hand=Decimal("500.000"),
                reserved=Decimal("0"),
            ),
            InventoryBalance(
                warehouse_id=active_wh.id,
                batch_id=b_held.id,
                on_hand=Decimal("100.000"),
                reserved=Decimal("0"),
            ),
        ]
    )
    db.commit()

    # Reorder recommendation check
    rec_resp = client.get("/api/v1/ai/recommendations/reorder", headers=owner_headers)
    assert rec_resp.status_code == 200
    target_rec = next(r for r in rec_resp.json() if r["sku"] == "ER-100G")
    assert target_rec["available_stock"] == 10.0
    assert target_rec["monthly_forecast"] == 300.0
    assert target_rec["forecast_source"] == "stored_sales_forecast"
    assert target_rec["reorder_needed"] is True

    # Expiry-risk check
    assert (
        client.get("/api/v1/ai/recommendations/expiry-risk", headers=dealer_headers).status_code
        == 403
    )
    risk_resp = client.get("/api/v1/ai/recommendations/expiry-risk", headers=owner_headers)
    assert risk_resp.status_code == 200
    risk_items = risk_resp.json()["items"]
    by_code = {item["batch_code"]: item for item in risk_items}
    assert b_expired.batch_code in by_code
    assert by_code[b_expired.batch_code]["risk_level"] == "CRITICAL_EXPIRED"
    assert b_valid.batch_code in by_code
    assert by_code[b_valid.batch_code]["risk_level"] == "LOW"
    assert b_inactive_wh.batch_code not in by_code
    assert b_held.batch_code not in by_code


def test_draft_lifecycle_list_edit_reject_and_distributor_price_attribution(
    client: TestClient, auth_headers, db: Session
):
    """Cover GET /ai/drafts, GET /ai/drafts/{id}, PATCH /ai/drafts/{id}, POST reject, and B9."""
    from app.audit.models import AuditLog
    from app.catalog.models import PriceList, PriceListItem
    from app.inventory.models import OrderItem

    owner_headers = auth_headers("owner")
    dist_headers = auth_headers("distributor")
    other_dealer_headers = auth_headers("dealer")

    cat = Category(name=f"Cat-Draft-{uuid.uuid4().hex[:6]}")
    db.add(cat)
    db.flush()
    prod = Product(name="Cardamom Pods", category_id=cat.id)
    db.add(prod)
    db.flush()
    var = ProductVariant(product_id=prod.id, sku=f"CP-{uuid.uuid4().hex[:6]}", pack_size_g=100)
    db.add(var)
    db.flush()

    mrp_pl = db.scalar(select(PriceList).where(PriceList.name == "MRP"))
    dist_pl = db.scalar(select(PriceList).where(PriceList.name == "DISTRIBUTOR"))
    db.add(PriceListItem(price_list_id=mrp_pl.id, variant_id=var.id, price=Decimal("200.00")))
    db.add(PriceListItem(price_list_id=dist_pl.id, variant_id=var.id, price=Decimal("140.00")))
    db.commit()

    # Distributor creates a draft via agent query or direct draft setup
    dist_me = client.get("/api/v1/auth/me", headers=dist_headers).json()
    dist_user_id = uuid.UUID(dist_me["id"])

    from app.ai.tools import execute_tool
    from app.auth.models import User

    dist_user = db.get(User, dist_user_id)
    created = execute_tool(
        db,
        dist_user,
        "create_order_draft",
        {"items": [{"variant_id": str(var.id), "quantity": "2"}]},
    )
    draft_id = created["draft_id"]
    assert created["items"][0]["price_list_code"] == "DISTRIBUTOR"

    # List drafts scoping
    dist_list = client.get("/api/v1/ai/drafts", headers=dist_headers)
    assert dist_list.status_code == 200
    assert [d["id"] for d in dist_list.json()] == [draft_id]

    other_list = client.get("/api/v1/ai/drafts", headers=other_dealer_headers)
    assert other_list.status_code == 200
    assert other_list.json() == []

    # Cross-user customer_id filter forbidden for non-owner
    assert (
        client.get(
            f"/api/v1/ai/drafts?customer_id={dist_user_id}", headers=other_dealer_headers
        ).status_code
        == 403
    )

    # Single draft get & RBAC
    assert (
        client.get(f"/api/v1/ai/drafts/{draft_id}", headers=other_dealer_headers).status_code == 403
    )
    assert client.get(f"/api/v1/ai/drafts/{draft_id}", headers=dist_headers).status_code == 200

    # Owner edits distributor's draft -> MUST preserve DISTRIBUTOR price (B9), not MRP!
    patch_resp = client.patch(
        f"/api/v1/ai/drafts/{draft_id}",
        json={"items": [{"variant_id": str(var.id), "quantity": "5"}], "notes": "Updated qty"},
        headers=owner_headers,
    )
    assert patch_resp.status_code == 200
    patched = patch_resp.json()
    assert patched["total_estimated"] == "700.00"  # 5 * 140.00 (DISTRIBUTOR), NOT 5 * 200.00
    assert patched["items"][0]["price_list_code"] == "DISTRIBUTOR"
    assert patched["notes"] == "Updated qty"

    # Owner approves distributor draft -> OrderItem.price_list_code must be DISTRIBUTOR
    approve_resp = client.post(f"/api/v1/ai/drafts/{draft_id}/approve", headers=owner_headers)
    assert approve_resp.status_code == 200
    order_id = uuid.UUID(approve_resp.json()["order_id"])
    order_item = db.scalar(select(OrderItem).where(OrderItem.order_id == order_id))
    assert order_item is not None
    assert order_item.price_list_code == "DISTRIBUTOR"

    # Cannot edit or reject already-approved draft
    assert (
        client.patch(
            f"/api/v1/ai/drafts/{draft_id}", json={"notes": "Late"}, headers=dist_headers
        ).status_code
        == 400
    )
    assert (
        client.post(f"/api/v1/ai/drafts/{draft_id}/reject", headers=dist_headers).status_code == 400
    )

    # Reject flow on a fresh draft
    created2 = execute_tool(
        db,
        dist_user,
        "create_order_draft",
        {"items": [{"variant_id": str(var.id), "quantity": "1"}]},
    )
    draft2_id = created2["draft_id"]
    rej_resp = client.post(
        f"/api/v1/ai/drafts/{draft2_id}/reject",
        json={"reason": "No longer needed"},
        headers=dist_headers,
    )
    assert rej_resp.status_code == 200
    assert rej_resp.json()["status"] == "rejected"
    assert (
        db.scalar(
            select(AuditLog).where(
                AuditLog.action == "REJECT_ORDER_DRAFT",
                AuditLog.entity_id == uuid.UUID(draft2_id),
            )
        )
        is not None
    )


def test_dealer_reorder_agent_flow_uses_order_history(
    client: TestClient, auth_headers, db: Session
):
    """POST /api/v1/ai/agent/query 'reorder my usual monthly stock' builds draft from orders."""
    from datetime import date, timedelta

    from app.ai.models import AIToolRun
    from app.catalog.models import PriceList, PriceListItem
    from app.inventory.models import InventoryBalance, ProductionBatch, Warehouse

    dealer_headers = auth_headers("dealer")
    consumer_headers = auth_headers("consumer")

    # 1. Consumer trying reorder must be denied (403) and logged as denied
    cons_resp = client.post(
        "/api/v1/ai/agent/query",
        json={"prompt": "reorder my usual monthly stock"},
        headers=consumer_headers,
    )
    assert cons_resp.status_code == 403
    assert (
        db.scalar(
            select(AIToolRun).where(
                AIToolRun.tool == "create_order_draft", AIToolRun.status == "denied"
            )
        )
        is not None
    )

    # 2. Dealer with NO order history gets helpful explanation and zero drafts
    no_hist_resp = client.post(
        "/api/v1/ai/agent/query",
        json={"prompt": "reorder my usual monthly stock"},
        headers=dealer_headers,
    )
    assert no_hist_resp.status_code == 200
    assert no_hist_resp.json()["tool_used"] is None
    assert no_hist_resp.json()["result"]["draft_created"] is False

    # 3. Seed catalog + stock + 2 prior non-cancelled orders + 1 cancelled order
    dealer_id = uuid.UUID(client.get("/api/v1/auth/me", headers=dealer_headers).json()["id"])

    wh = Warehouse(code=f"WH-REO-{uuid.uuid4().hex[:6]}", name="Reorder WH", is_active=True)
    cat = Category(name=f"Cat-Reo-{uuid.uuid4().hex[:6]}")
    db.add_all([wh, cat])
    db.flush()
    prod = Product(name="Royal Garam Masala", category_id=cat.id)
    db.add(prod)
    db.flush()
    var = ProductVariant(product_id=prod.id, sku="RGM-250G", pack_size_g=250)
    db.add(var)
    db.flush()

    dealer_pl = db.scalar(select(PriceList).where(PriceList.name == "DEALER"))
    db.add(PriceListItem(price_list_id=dealer_pl.id, variant_id=var.id, price=Decimal("120.00")))

    batch = ProductionBatch(
        variant_id=var.id,
        batch_code=f"BAT-REO-{uuid.uuid4().hex[:6]}",
        expiry_date=date.today() + timedelta(days=90),
        status="released",
    )
    db.add(batch)
    db.flush()
    db.add(
        InventoryBalance(
            warehouse_id=wh.id, batch_id=batch.id, on_hand=Decimal("80.000"), reserved=Decimal("0")
        )
    )

    from app.orders.models import OrderItem

    # Two active orders: 10 and 20 -> usual avg = 15
    for num, qty in (("ORD-H1", Decimal("10.000")), ("ORD-H2", Decimal("20.000"))):
        o = Order(
            order_number=f"{num}-{uuid.uuid4().hex[:4]}",
            customer_id=dealer_id,
            order_type="sales",
            status="delivered",
            total_amount=qty * Decimal("120.00"),
        )
        db.add(o)
        db.flush()
        db.add(
            OrderItem(
                order_id=o.id,
                variant_id=var.id,
                quantity=qty,
                unit_price_snapshot=Decimal("120.00"),
                price_list_code="DEALER",
                line_total=qty * Decimal("120.00"),
            )
        )
    # Cancelled order with huge qty 999 must be IGNORED
    o_can = Order(
        order_number=f"ORD-HCAN-{uuid.uuid4().hex[:4]}",
        customer_id=dealer_id,
        order_type="sales",
        status="cancelled",
        total_amount=Decimal("99900.00"),
    )
    db.add(o_can)
    db.flush()
    db.add(
        OrderItem(
            order_id=o_can.id,
            variant_id=var.id,
            quantity=Decimal("999.000"),
            unit_price_snapshot=Decimal("120.00"),
            price_list_code="DEALER",
            line_total=Decimal("119880.00"),
        )
    )
    db.commit()

    reorder_resp = client.post(
        "/api/v1/ai/agent/query",
        json={"prompt": "reorder my usual monthly stock"},
        headers=dealer_headers,
    )
    assert reorder_resp.status_code == 200
    body = reorder_resp.json()
    assert body["tool_used"] == "create_order_draft"
    result = body["result"]
    assert result["status"] == "draft"
    assert result["requires_human_approval"] is True
    assert result["total_estimated"] == "1800.00"  # 15 * 120.00
    assert result["items"][0]["sku"] == "RGM-250G"
    assert result["items"][0]["quantity"] == "15"
    assert result["items"][0]["price_list_code"] == "DEALER"
    assert result["items"][0]["available_stock"] == "80.000"
    assert "Average of 15" in result["items"][0]["reason"]


def test_ai_review_edge_cases_slow_routing_empty_draft_and_patch_caps(
    client: TestClient, auth_headers, db: Session, monkeypatch
):
    """Regression coverage for slow routing, agent args, empty/inactive drafts, and PATCH caps."""
    from app.ai import router as ai_router_module
    from app.ai.llm_adapter import MockLLMAdapter
    from app.ai.models import AIToolRun
    from app.catalog.models import PriceList, PriceListItem

    # 1. MockLLMAdapter routes slow-moving inventory/stock prompts to get_slow_movers
    adapter = MockLLMAdapter()
    assert adapter.generate_json("User request: Show slow moving inventory")["tool"] == (
        "get_slow_movers"
    )
    assert adapter.generate_json("User request: Which stock is slow moving?")["tool"] == (
        "get_slow_movers"
    )

    owner_headers = auth_headers("owner")
    dealer_headers = auth_headers("dealer")
    dealer_id = uuid.UUID(client.get("/api/v1/auth/me", headers=dealer_headers).json()["id"])

    # 2. Empty draft cannot be approved (returns 400 EMPTY_DRAFT, creates zero orders)
    empty_draft = OrderDraft(
        customer_id=dealer_id,
        items=[],
        total_estimated=Decimal("0.00"),
        status="draft",
    )
    db.add(empty_draft)
    db.commit()
    empty_resp = client.post(f"/api/v1/ai/drafts/{empty_draft.id}/approve", headers=dealer_headers)
    assert empty_resp.status_code == 400
    assert empty_resp.json()["code"] == "EMPTY_DRAFT"
    db.refresh(empty_draft)
    assert empty_draft.status == "draft"
    assert db.scalars(select(Order)).all() == []

    # 3. PATCH draft preserves reason, refreshes available_stock, enforces merged 10,000 cap
    cat = Category(name=f"Cat-Edge-{uuid.uuid4().hex[:6]}")
    db.add(cat)
    db.flush()
    prod = Product(name="Edge Cardamom", category_id=cat.id, is_active=True)
    db.add(prod)
    db.flush()
    var = ProductVariant(product_id=prod.id, sku="EC-100G", pack_size_g=100, is_active=True)
    db.add(var)
    db.flush()
    dealer_pl = db.scalar(select(PriceList).where(PriceList.name == "DEALER"))
    db.add(PriceListItem(price_list_id=dealer_pl.id, variant_id=var.id, price=Decimal("90.00")))
    db.commit()

    draft = OrderDraft(
        customer_id=dealer_id,
        items=[
            {
                "variant_id": str(var.id),
                "sku": var.sku,
                "quantity": "5",
                "unit_price": "90.00",
                "line_total": "450.00",
                "price_list_code": "DEALER",
                "reason": "Usual monthly demand",
                "available_stock": "0.000",
            }
        ],
        total_estimated=Decimal("450.00"),
        status="draft",
    )
    db.add(draft)
    db.commit()

    # Duplicate items summing > 10,000 must be rejected
    cap_resp = client.patch(
        f"/api/v1/ai/drafts/{draft.id}",
        headers=dealer_headers,
        json={
            "items": [
                {"variant_id": str(var.id), "quantity": "6000"},
                {"variant_id": str(var.id), "quantity": "6000"},
            ]
        },
    )
    assert cap_resp.status_code == 400
    assert cap_resp.json()["code"] == "QUANTITY_TOO_LARGE"

    # Valid edit preserves reason and refreshes available_stock
    patch_ok = client.patch(
        f"/api/v1/ai/drafts/{draft.id}",
        headers=dealer_headers,
        json={"items": [{"variant_id": str(var.id), "quantity": "8"}]},
    )
    assert patch_ok.status_code == 200
    patched_item = patch_ok.json()["items"][0]
    assert patched_item["reason"] == "Usual monthly demand"
    assert patched_item["available_stock"] == "0.000"
    assert patch_ok.json()["total_estimated"] == "720.00"

    # Inactive variant blocks draft approval (VARIANT_INACTIVE)
    var.is_active = False
    db.commit()
    inact_resp = client.post(f"/api/v1/ai/drafts/{draft.id}/approve", headers=dealer_headers)
    assert inact_resp.status_code == 400
    assert inact_resp.json()["code"] == "VARIANT_INACTIVE"
    db.refresh(draft)
    assert draft.status == "draft"

    # 4. Agent query handles null/non-dict arguments and direct answer safely without 500
    class StubLLM:
        def __init__(self, response):
            self.response = response
            self.generate_calls = 0

        def generate(self, *_a, **_kw):
            self.generate_calls += 1
            return "fallback"

        def generate_json(self, *_a, **_kw):
            return self.response

    null_args_stub = StubLLM({"tool": "check_stock", "arguments": None})
    monkeypatch.setattr(ai_router_module, "get_llm_adapter", lambda: null_args_stub)
    r_null = client.post("/api/v1/ai/agent/query", json={"prompt": "test"}, headers=owner_headers)
    assert r_null.status_code == 200
    assert r_null.json()["tool_used"] == "check_stock"

    bad_args_stub = StubLLM({"tool": "check_stock", "arguments": ["bad"]})
    monkeypatch.setattr(ai_router_module, "get_llm_adapter", lambda: bad_args_stub)
    r_bad = client.post("/api/v1/ai/agent/query", json={"prompt": "test"}, headers=owner_headers)
    assert r_bad.status_code == 400
    assert r_bad.json()["code"] == "TOOL_INVALID_ARGS"
    assert (
        db.scalar(
            select(AIToolRun).where(AIToolRun.tool == "check_stock", AIToolRun.status == "error")
        )
        is not None
    )

    direct_stub = StubLLM({"answer": "Direct conversational answer."})
    monkeypatch.setattr(ai_router_module, "get_llm_adapter", lambda: direct_stub)
    r_direct = client.post(
        "/api/v1/ai/agent/query", json={"prompt": "hello"}, headers=owner_headers
    )
    assert r_direct.status_code == 200
    assert r_direct.json()["message"] == "Direct conversational answer."
    assert direct_stub.generate_calls == 0
