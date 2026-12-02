"""Role-scoped read contracts for warehouse inventory screens (T-044)."""

import uuid
from datetime import date, timedelta
from decimal import Decimal

import pytest
from sqlalchemy.orm import Session

from app.auth.models import User
from app.auth.security import create_access_token
from app.catalog.models import Category, Product, ProductVariant
from app.inventory.models import (
    InventoryBalance,
    ProductionBatch,
    StockMovement,
    Warehouse,
)
from tests.conftest import _make_user


def _auth_header(user: User) -> dict[str, str]:
    token = create_access_token({"sub": str(user.id), "role": user.role.name})
    return {"Authorization": f"Bearer {token}"}


def _stock_records(db: Session) -> tuple[Warehouse, ProductionBatch, InventoryBalance]:
    warehouse = Warehouse(code="WH-READ-01", name="Read API Warehouse", is_primary=True)
    category = Category(name=f"Read API Category {uuid.uuid4().hex[:8]}")
    db.add_all([warehouse, category])
    db.flush()

    product = Product(name="Read API Spice", category_id=category.id)
    db.add(product)
    db.flush()
    variant = ProductVariant(
        product_id=product.id,
        sku=f"READ-{uuid.uuid4().hex[:8]}",
        pack_size_g=250,
    )
    db.add(variant)
    db.flush()

    batch = ProductionBatch(
        variant_id=variant.id,
        batch_code=f"BATCH-{uuid.uuid4().hex[:8]}",
        expiry_date=date.today() + timedelta(days=180),
        status="released",
    )
    db.add(batch)
    db.flush()
    balance = InventoryBalance(
        warehouse_id=warehouse.id,
        batch_id=batch.id,
        on_hand=Decimal("10.125"),
        reserved=Decimal("2.000"),
    )
    db.add(balance)
    db.flush()
    db.add(
        StockMovement(
            warehouse_id=warehouse.id,
            batch_id=batch.id,
            balance_id=balance.id,
            movement_type="receipt",
            quantity=Decimal("10.125"),
            reference_type="test_receipt",
            reference_id=str(uuid.uuid4()),
            operation_key=f"test-read-{uuid.uuid4()}",
            reason_category=None,
            notes="Read endpoint fixture",
        )
    )
    db.commit()
    return warehouse, batch, balance


def test_inventory_balance_and_ledger_reads_keep_decimal_values(client, db: Session) -> None:
    user = _make_user(db, email="inventory-read@test.com", role_name="warehouse")
    warehouse, batch, balance = _stock_records(db)
    headers = _auth_header(user)

    response = client.get(
        f"/api/v1/inventory?warehouse_id={warehouse.id}&batch_id={batch.id}&limit=1",
        headers=headers,
    )

    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 1
    assert body["items"][0]["balance_id"] == str(balance.id)
    assert body["items"][0]["batch_code"] == batch.batch_code
    assert body["items"][0]["on_hand"] == "10.125"
    assert body["items"][0]["reserved"] == "2.000"
    assert body["items"][0]["available"] == "8.125"

    movement_response = client.get(
        f"/api/v1/inventory/movements?warehouse_id={warehouse.id}&movement_type=receipt",
        headers=headers,
    )

    assert movement_response.status_code == 200
    movement_body = movement_response.json()
    assert movement_body["total"] == 1
    assert movement_body["items"][0]["batch_id"] == str(batch.id)
    assert movement_body["items"][0]["quantity"] == "10.125"

    options_response = client.get(
        "/api/v1/inventory/adjustment-options?limit=1",
        headers=headers,
    )
    assert options_response.status_code == 200
    assert options_response.json()["items"][0]["batch_id"] == str(batch.id)


def test_inventory_lists_active_warehouses_for_authorized_roles(client, db: Session) -> None:
    user = _make_user(db, email="factory-read@test.com", role_name="factory")
    active = Warehouse(code="WH-ACTIVE", name="Active Warehouse", is_active=True)
    inactive = Warehouse(code="WH-INACTIVE", name="Inactive Warehouse", is_active=False)
    db.add_all([active, inactive])
    db.commit()

    response = client.get("/api/v1/inventory/warehouses", headers=_auth_header(user))

    assert response.status_code == 200
    assert [item["id"] for item in response.json()] == [str(active.id)]
    all_response = client.get(
        "/api/v1/inventory/warehouses?include_inactive=true",
        headers=_auth_header(user),
    )
    assert all_response.status_code == 200
    assert {item["id"] for item in all_response.json()} == {str(active.id), str(inactive.id)}


@pytest.mark.parametrize(
    "path",
    [
        "/api/v1/inventory",
        "/api/v1/inventory/movements",
        "/api/v1/inventory/warehouses",
        "/api/v1/inventory/adjustment-options",
    ],
)
def test_consumer_cannot_read_internal_inventory(path: str, client, db: Session) -> None:
    user = _make_user(db, email=f"consumer-{uuid.uuid4().hex[:8]}@test.com", role_name="consumer")

    response = client.get(path, headers=_auth_header(user))

    assert response.status_code == 403


@pytest.mark.parametrize(
    "path",
    [
        "/api/v1/inventory",
        "/api/v1/inventory/movements",
        "/api/v1/inventory/warehouses",
        "/api/v1/inventory/adjustment-options",
    ],
)
def test_inventory_reads_require_authentication(path: str, client) -> None:
    response = client.get(path)

    assert response.status_code == 401
