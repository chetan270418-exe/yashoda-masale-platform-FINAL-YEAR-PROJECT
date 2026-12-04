"""Tests for Phase 5 (C): Bi-directional Traceability & AI Product Recall Intelligence."""

from __future__ import annotations

import uuid
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.audit.models import AuditLog
from app.auth.models import User
from app.auth.security import create_access_token
from app.catalog.models import Category, PriceList, PriceListItem, Product, ProductVariant
from app.inventory.models import Warehouse
from app.orders import service as order_service
from app.orders.schemas import OrderCreate, OrderItemCreate
from app.procurement.models import MaterialLot, RawMaterial, Supplier
from app.production import service as production_service
from app.production.schemas import QualityParameterCreate
from app.traceability import service as trace_service
from tests.conftest import _make_user


def _auth_header(user: User) -> dict[str, str]:
    token = create_access_token({"sub": str(user.id), "email": user.email, "role": user.role.name})
    return {"Authorization": f"Bearer {token}"}


def test_bidirectional_lineage_and_human_approved_recall_workflow(
    client: TestClient, db: Session
) -> None:
    owner = _make_user(
        db,
        email=f"rec-owner-{uuid.uuid4().hex[:6]}@test.com",
        role_name="owner",
        full_name="Owner One",
    )
    factory = _make_user(
        db,
        email=f"rec-fac-{uuid.uuid4().hex[:6]}@test.com",
        role_name="factory",
        full_name="Factory Mgr",
    )
    distributor = _make_user(
        db,
        email=f"rec-dist-{uuid.uuid4().hex[:6]}@test.com",
        role_name="distributor",
        full_name="West Dist",
    )
    dealer = _make_user(
        db,
        email=f"rec-dlr-{uuid.uuid4().hex[:6]}@test.com",
        role_name="dealer",
        full_name="Satara Dealer",
    )

    # 1. Master catalog + pricing + warehouse
    cat = Category(id=uuid.uuid4(), name=f"RecallCat-{uuid.uuid4().hex[:5]}")
    db.add(cat)
    db.flush()
    prod = Product(id=uuid.uuid4(), name="Garam Masala Special", category_id=cat.id, is_active=True)
    db.add(prod)
    db.flush()
    var = ProductVariant(
        id=uuid.uuid4(),
        product_id=prod.id,
        sku=f"GMS-250G-{uuid.uuid4().hex[:5]}",
        pack_size_g=250,
        is_active=True,
    )
    db.add(var)
    db.flush()

    for pl_name, price in (("MRP", "200.00"), ("DEALER", "150.00"), ("DISTRIBUTOR", "130.00")):
        pl = db.scalar(select(PriceList).where(PriceList.name == pl_name))
        assert pl is not None
        db.add(
            PriceListItem(
                id=uuid.uuid4(),
                price_list_id=pl.id,
                variant_id=var.id,
                price=Decimal(price),
                valid_from=datetime.now(UTC) - timedelta(days=1),
            )
        )

    wh = Warehouse(
        id=uuid.uuid4(),
        code=f"WH-REC-{uuid.uuid4().hex[:5]}",
        name="Satara Central WH",
        is_primary=True,
        is_active=True,
    )
    db.add(wh)

    # 2. Procurement: Supplier -> RawMaterial -> MaterialLot
    supplier = Supplier(
        id=uuid.uuid4(),
        code=f"SUP-REC-{uuid.uuid4().hex[:5]}",
        name="Kolhapur Chilli Co-op",
        contact_email="coop@example.com",
    )
    raw_mat = RawMaterial(
        id=uuid.uuid4(),
        code=f"RM-CHILLI-{uuid.uuid4().hex[:5]}",
        name="Whole Red Chilli",
        unit="kg",
    )
    db.add_all([supplier, raw_mat])
    db.flush()

    lot = MaterialLot(
        id=uuid.uuid4(),
        lot_code=f"LOT-CHILLI-{uuid.uuid4().hex[:5]}",
        supplier_id=supplier.id,
        raw_material_id=raw_mat.id,
        quantity=Decimal("500.000"),
        unit_cost=Decimal("180.00"),
        received_on=date.today() - timedelta(days=15),
        expiry_date=date.today() + timedelta(days=365),
    )
    db.add(lot)
    db.commit()

    # 3. Production batch linked to raw material lot + QC released + stocked + public QR token
    param = production_service.create_quality_parameter(
        db,
        QualityParameterCreate(
            code=f"MOIST-{uuid.uuid4().hex[:4]}",
            name="Moisture",
            unit="%",
            min_value=Decimal("2.0000"),
            max_value=Decimal("12.0000"),
            is_placeholder=False,
        ),
        actor_id=factory.id,
    )
    plan = production_service.create_production_plan(
        db,
        variant_id=var.id,
        planned_qty=Decimal("200.000"),
        planned_start=date.today() - timedelta(days=5),
        planned_end=date.today(),
        actor_id=factory.id,
    )
    batch = production_service.create_batch_from_plan(
        db,
        plan_id=plan.id,
        batch_code=f"BATCH-REC-{uuid.uuid4().hex[:5]}",
        manufactured_at=date.today() - timedelta(days=3),
        expiry_date=date.today() + timedelta(days=200),
        actor_id=factory.id,
        actual_qty=Decimal("200.000"),
        material_lots=[{"material_lot_id": lot.id, "quantity_used": Decimal("50.000")}],
    )
    production_service.advance_batch(
        db, batch_id=batch.id, to_status="in_production", actor_id=factory.id
    )
    production_service.advance_batch(
        db, batch_id=batch.id, to_status="quality_pending", actor_id=factory.id
    )
    production_service.record_quality_check(
        db,
        batch_id=batch.id,
        parameter_id=param.id,
        measured_value=Decimal("7.5000"),
        actor_id=factory.id,
    )
    production_service.record_quality_decision(
        db, batch_id=batch.id, decision="released", remarks="QC ok", actor_id=factory.id
    )
    production_service.release_batch_to_stock(
        db, batch_id=batch.id, warehouse_id=wh.id, actor_id=factory.id
    )
    token_info = trace_service.issue_batch_token(db, batch_id=batch.id, actor_id=factory.id)
    public_token = token_info["public_token"]

    # 4. Orders placed and reserved by Distributor & Dealer
    dist_order, _ = order_service.create_order(
        db,
        distributor,
        OrderCreate(items=[OrderItemCreate(variant_id=var.id, quantity=Decimal("40.000"))]),
    )
    order_service.reserve_order(db, dist_order.id, warehouse_id=wh.id, actor_id=owner.id)

    dealer_order, _ = order_service.create_order(
        db,
        dealer,
        OrderCreate(items=[OrderItemCreate(variant_id=var.id, quantity=Decimal("25.000"))]),
    )
    order_service.reserve_order(db, dealer_order.id, warehouse_id=wh.id, actor_id=owner.id)

    # 5. Bi-directional lineage verification via HTTP endpoints
    lot_lineage = client.get(
        f"/api/v1/recalls/lineage/material-lot/{lot.id}", headers=_auth_header(owner)
    )
    assert lot_lineage.status_code == 200
    ll_data = lot_lineage.json()
    assert ll_data["suppliers"][0]["name"] == "Kolhapur Chilli Co-op"
    assert ll_data["production_batches"][0]["batch_code"] == batch.batch_code
    assert ll_data["impact_summary"]["affected_distributors_count"] == 1
    assert ll_data["impact_summary"]["affected_dealers_count"] == 1
    assert ll_data["impact_summary"]["warehouse_available_units"] == "135.000"

    order_lineage = client.get(
        f"/api/v1/recalls/lineage/order/{dealer_order.id}", headers=_auth_header(factory)
    )
    assert order_lineage.status_code == 200
    ol_data = order_lineage.json()
    assert ol_data["material_lots"][0]["lot_code"] == lot.lot_code
    assert ol_data["suppliers"][0]["name"] == "Kolhapur Chilli Co-op"

    # Dealer cannot view internal lineage
    assert (
        client.get(
            f"/api/v1/recalls/lineage/batch/{batch.id}", headers=_auth_header(dealer)
        ).status_code
        == 403
    )

    # 6. Create Recall Investigation (starts strictly DRAFT, batch stays 'released')
    recall_resp = client.post(
        "/api/v1/recalls",
        json={
            "trigger_type": "material_lot",
            "trigger_id": str(lot.id),
            "title": "Precautionary Moisture Hold",
            "reason": "Supplier reported post-shipment moisture excursion in raw chilli lot.",
            "severity": "critical",
        },
        headers=_auth_header(factory),
    )
    assert recall_resp.status_code == 201
    recall = recall_resp.json()
    assert recall["status"] == "draft"
    assert len(recall["notification_drafts"]) == 3  # 1 distributor + 1 dealer + 1 warehouse hold
    assert all(d["approval_status"] == "draft" for d in recall["notification_drafts"])

    # Factory cannot approve recall (Owner only)
    factory_approve = client.post(
        f"/api/v1/recalls/{recall['id']}/approve",
        json={"approve_notifications": True, "hold_affected_batches": True},
        headers=_auth_header(factory),
    )
    assert factory_approve.status_code == 403

    # Owner approves recall & holds affected batches
    approve_resp = client.post(
        f"/api/v1/recalls/{recall['id']}/approve",
        json={
            "approve_notifications": True,
            "hold_affected_batches": True,
            "approval_notes": "Quarantine warehouse stock and notify partners immediately.",
        },
        headers=_auth_header(owner),
    )
    assert approve_resp.status_code == 200
    outcome = approve_resp.json()
    assert outcome["recall"]["status"] == "approved"
    assert outcome["approved_notification_count"] == 3
    assert batch.batch_code in outcome["held_batch_codes"]

    # Held batch can no longer be reserved by FEFO (Invariant B1 / B2)
    extra_order, _ = order_service.create_order(
        db,
        dealer,
        OrderCreate(items=[OrderItemCreate(variant_id=var.id, quantity=Decimal("5.000"))]),
    )
    reserve_blocked = client.post(
        f"/api/v1/orders/{extra_order.id}/reserve",
        json={"warehouse_id": str(wh.id)},
        headers=_auth_header(owner),
    )
    assert reserve_blocked.status_code == 400

    # Public QR page reflects 'on hold' without leaking supplier/partner secrets (Invariant B11)
    qr_resp = client.get(f"/api/v1/traceability/{public_token}")
    assert qr_resp.status_code == 200
    qr_json = qr_resp.json()
    assert qr_json["release_status"] == "on hold"
    assert "Kolhapur Chilli Co-op" not in str(qr_json)
    assert "West Dist" not in str(qr_json)
    assert "Satara Dealer" not in str(qr_json)

    # Audit log recorded BATCH_RECALLED & RECALL_APPROVED
    assert (
        db.scalar(
            select(AuditLog).where(
                AuditLog.entity == "recall_investigations",
                AuditLog.action == "RECALL_APPROVED",
            )
        )
        is not None
    )
