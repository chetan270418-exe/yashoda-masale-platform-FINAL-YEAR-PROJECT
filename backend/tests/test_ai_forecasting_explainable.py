"""Tests for Phase 3 (A): Explainable AI Demand Forecasting, WAPE, and 30-day breakdown."""

from __future__ import annotations

import uuid
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.ai.forecasting.engine import calculate_metrics
from app.auth.models import User
from app.auth.security import create_access_token
from app.catalog.models import Category, Product, ProductVariant
from app.inventory.models import InventoryBalance, ProductionBatch, Warehouse
from tests.conftest import _make_user


def _auth_header(user: User) -> dict[str, str]:
    token = create_access_token({"sub": str(user.id), "email": user.email, "role": user.role.name})
    return {"Authorization": f"Bearer {token}"}


def test_calculate_wape_exact_and_zero_actual_edge_case() -> None:
    actuals = [Decimal("100.0"), Decimal("300.0")]
    preds = [Decimal("120.0"), Decimal("240.0")]
    # |120-100| + |240-300| = 20 + 60 = 80; sum(actuals) = 400 -> WAPE = 20.0000%
    metrics = calculate_metrics(actuals, preds)
    assert metrics["wape"] == Decimal("20.0000")

    zero_metrics = calculate_metrics([Decimal("0"), Decimal("0")], [Decimal("5"), Decimal("5")])
    assert zero_metrics["wape"] is None
    assert zero_metrics["mape"] is None


def test_forecasts_wape_and_explainable_reorder_breakdown(client: TestClient, db: Session) -> None:
    owner = _make_user(db, email=f"fc-owner-{uuid.uuid4().hex[:6]}@test.com", role_name="owner")
    headers = _auth_header(owner)

    cat = Category(id=uuid.uuid4(), name=f"FcCat-{uuid.uuid4().hex[:6]}")
    db.add(cat)
    db.flush()
    prod = Product(id=uuid.uuid4(), name="Kanda Lasun Masala", category_id=cat.id, is_active=True)
    db.add(prod)
    db.flush()
    var = ProductVariant(
        id=uuid.uuid4(),
        product_id=prod.id,
        sku=f"KLM-250G-{uuid.uuid4().hex[:4]}",
        pack_size_g=250,
        is_active=True,
    )
    db.add(var)
    db.flush()

    wh = Warehouse(
        id=uuid.uuid4(),
        code=f"WH-FC-{uuid.uuid4().hex[:5]}",
        name="Satara Central",
        is_primary=True,
        is_active=True,
    )
    db.add(wh)
    db.flush()

    soon_expiry = date.today() + timedelta(days=20)
    batch = ProductionBatch(
        id=uuid.uuid4(),
        batch_code=f"BATCH-FC-{uuid.uuid4().hex[:5]}",
        variant_id=var.id,
        status="released",
        manufactured_at=date.today() - timedelta(days=10),
        expiry_date=soon_expiry,
    )
    db.add(batch)
    db.flush()

    db.add(
        InventoryBalance(
            id=uuid.uuid4(),
            warehouse_id=wh.id,
            batch_id=batch.id,
            on_hand=Decimal("40.000"),
            reserved=Decimal("0.000"),
        )
    )
    db.commit()

    fc_resp = client.get(f"/api/v1/ai/forecasts?variant_id={var.id}", headers=headers)
    assert fc_resp.status_code == 200
    evals = fc_resp.json()
    assert len(evals) == 3
    for row in evals:
        assert row["wape"] is not None
        assert Decimal(str(row["wape"])) >= Decimal("0")

    rec_resp = client.get("/api/v1/ai/recommendations/reorder", headers=headers)
    assert rec_resp.status_code == 200
    items = rec_resp.json()
    target = next(r for r in items if r["variant_id"] == str(var.id))
    assert target["predicted_monthly_demand"] == target["monthly_forecast"]
    assert target["available_stock"] == 40.0
    assert target["expected_shortfall"] > 0
    assert target["recommended_action"] == "REORDER_IMMEDIATELY"
    assert target["earliest_expiry_date"] == soon_expiry.isoformat()
    assert target["expiring_stock_30d"] == 40.0
    assert "40.0 available units" in target["explanation"]
    assert soon_expiry.isoformat() in target["explanation"]
    assert datetime.now(UTC) is not None
