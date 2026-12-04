"""Bi-directional Supply Chain Lineage & AI Product Recall Intelligence Service (Phase 5).

Traceability chain covered:
    Supplier -> Raw Material -> Material Lot -> Production Batch -> QC ->
    Warehouse -> Order / Shipment -> Distributor / Dealer / Consumer

Safety invariants:
- Rules §8: AI recall report and partner notifications start strictly as DRAFTs until a
  human owner explicitly approves them.
- Invariant B1 / B2: Placing a recalled batch 'on_hold' uses production.service.advance_batch,
  immediately excluding it from FEFO allocation and recording BATCH_RECALLED in audit_logs.
- Invariant B11: Public QR lookup (/api/v1/traceability/{token}) continues returning only
  allow-listed public fields and never leaks supplier, distributor, dealer, or consumer info.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import desc, select
from sqlalchemy.orm import Session, joinedload

from app.ai.llm_adapter import get_llm_adapter
from app.ai.models import AIToolRun
from app.audit.service import log_action
from app.auth.models import User
from app.catalog.models import Product, ProductVariant
from app.core.config import get_settings
from app.core.errors import AppError
from app.inventory.models import (
    InventoryBalance,
    Order,
    OrderItem,
    ProductionBatch,
    StockReservation,
    Warehouse,
)
from app.orders.models import Shipment
from app.procurement.models import MaterialLot, RawMaterial, Supplier
from app.production import service as production_service
from app.production.models import BatchMaterialLot, QualityCheck, QualityDecision
from app.traceability.models import RecallInvestigation


def build_traceability_lineage(
    db: Session,
    *,
    target_type: str,
    target_id: uuid.UUID,
) -> dict[str, Any]:
    """Build complete bi-directional lineage across procurement, production, QC, and orders."""
    normalized_type = (target_type or "").strip().lower()
    seed_lot_ids: set[uuid.UUID] = set()
    seed_batch_ids: set[uuid.UUID] = set()
    seed_supplier_ids: set[uuid.UUID] = set()

    if normalized_type == "material_lot":
        lot = db.get(MaterialLot, target_id)
        if lot is None:
            raise AppError("MATERIAL_LOT_NOT_FOUND", f"Material lot '{target_id}' not found.", 404)
        seed_lot_ids.add(lot.id)
        seed_supplier_ids.add(lot.supplier_id)
        links = db.scalars(
            select(BatchMaterialLot).where(BatchMaterialLot.material_lot_id == lot.id)
        ).all()
        seed_batch_ids.update(link.batch_id for link in links)
    elif normalized_type == "supplier":
        supplier = db.get(Supplier, target_id)
        if supplier is None:
            raise AppError("SUPPLIER_NOT_FOUND", f"Supplier '{target_id}' not found.", 404)
        seed_supplier_ids.add(supplier.id)
        lots = db.scalars(select(MaterialLot).where(MaterialLot.supplier_id == supplier.id)).all()
        seed_lot_ids.update(lot.id for lot in lots)
        if seed_lot_ids:
            links = db.scalars(
                select(BatchMaterialLot).where(BatchMaterialLot.material_lot_id.in_(seed_lot_ids))
            ).all()
            seed_batch_ids.update(link.batch_id for link in links)
    elif normalized_type == "production_batch":
        batch = db.get(ProductionBatch, target_id)
        if batch is None:
            raise AppError("BATCH_NOT_FOUND", f"Production batch '{target_id}' not found.", 404)
        seed_batch_ids.add(batch.id)
    elif normalized_type == "order":
        order = db.get(Order, target_id)
        if order is None:
            raise AppError("ORDER_NOT_FOUND", f"Order '{target_id}' not found.", 404)
        res_rows = db.execute(
            select(InventoryBalance.batch_id)
            .join(StockReservation, StockReservation.balance_id == InventoryBalance.id)
            .join(OrderItem, OrderItem.id == StockReservation.order_item_id)
            .where(OrderItem.order_id == order.id, StockReservation.status != "released")
        ).all()
        seed_batch_ids.update(row[0] for row in res_rows)
    else:
        raise AppError(
            "INVALID_TRACE_TARGET",
            "target_type must be one of: material_lot, production_batch, supplier, order.",
            400,
        )

    # Walk upstream from batches to material lots, raw materials, and suppliers
    batch_links: list[BatchMaterialLot] = []
    if seed_batch_ids:
        batch_links = list(
            db.scalars(
                select(BatchMaterialLot).where(BatchMaterialLot.batch_id.in_(seed_batch_ids))
            ).all()
        )
        seed_lot_ids.update(link.material_lot_id for link in batch_links)

    lots_rows: list[MaterialLot] = []
    if seed_lot_ids:
        lots_rows = list(
            db.scalars(
                select(MaterialLot)
                .options(joinedload(MaterialLot.supplier), joinedload(MaterialLot.raw_material))
                .where(MaterialLot.id.in_(seed_lot_ids))
            ).all()
        )
        seed_supplier_ids.update(lot.supplier_id for lot in lots_rows)

    suppliers_rows: list[Supplier] = []
    if seed_supplier_ids:
        suppliers_rows = list(
            db.scalars(select(Supplier).where(Supplier.id.in_(seed_supplier_ids))).all()
        )

    raw_materials_map: dict[uuid.UUID, RawMaterial] = {
        lot.raw_material.id: lot.raw_material for lot in lots_rows if lot.raw_material is not None
    }

    # Production batches & variants
    batches_data: list[dict[str, Any]] = []
    batch_code_by_id: dict[uuid.UUID, str] = {}
    if seed_batch_ids:
        batch_rows = db.execute(
            select(ProductionBatch, ProductVariant, Product)
            .join(ProductVariant, ProductVariant.id == ProductionBatch.variant_id)
            .join(Product, Product.id == ProductVariant.product_id)
            .where(ProductionBatch.id.in_(seed_batch_ids))
            .order_by(ProductionBatch.created_at.asc())
        ).all()
        for batch, variant, product in batch_rows:
            batch_code_by_id[batch.id] = batch.batch_code
            batches_data.append(
                {
                    "batch_id": str(batch.id),
                    "batch_code": batch.batch_code,
                    "variant_id": str(variant.id),
                    "sku": variant.sku,
                    "product_name": product.name,
                    "status": batch.status,
                    "manufactured_at": (
                        batch.manufactured_at.isoformat() if batch.manufactured_at else None
                    ),
                    "expiry_date": batch.expiry_date.isoformat(),
                    "planned_qty": (
                        str(batch.planned_qty) if batch.planned_qty is not None else None
                    ),
                    "actual_qty": str(batch.actual_qty) if batch.actual_qty is not None else None,
                }
            )

    # QC checks & decisions per batch
    quality_records: list[dict[str, Any]] = []
    if seed_batch_ids:
        for b_id in sorted(seed_batch_ids):
            checks = db.scalars(select(QualityCheck).where(QualityCheck.batch_id == b_id)).all()
            decisions = db.scalars(
                select(QualityDecision)
                .where(QualityDecision.batch_id == b_id)
                .order_by(desc(QualityDecision.decided_at))
            ).all()
            latest_dec = decisions[0] if decisions else None
            quality_records.append(
                {
                    "batch_id": str(b_id),
                    "batch_code": batch_code_by_id.get(b_id, str(b_id)),
                    "checks_count": len(checks),
                    "failed_checks": sum(1 for c in checks if c.passed is False),
                    "placeholder_checks": sum(1 for c in checks if c.passed is None),
                    "latest_decision": latest_dec.decision if latest_dec else None,
                    "decided_at": latest_dec.decided_at.isoformat() if latest_dec else None,
                    "remarks": latest_dec.remarks if latest_dec else None,
                }
            )

    # Warehouse balances
    warehouse_balances: list[dict[str, Any]] = []
    balance_ids: list[uuid.UUID] = []
    total_wh_on_hand = Decimal("0.000")
    total_wh_available = Decimal("0.000")
    if seed_batch_ids:
        bal_rows = db.execute(
            select(InventoryBalance, Warehouse)
            .join(Warehouse, Warehouse.id == InventoryBalance.warehouse_id)
            .where(InventoryBalance.batch_id.in_(seed_batch_ids))
            .order_by(Warehouse.code.asc())
        ).all()
        for bal, wh in bal_rows:
            balance_ids.append(bal.id)
            total_wh_on_hand += Decimal(str(bal.on_hand))
            total_wh_available += Decimal(str(bal.available))
            warehouse_balances.append(
                {
                    "balance_id": str(bal.id),
                    "warehouse_id": str(wh.id),
                    "warehouse_code": wh.code,
                    "warehouse_name": wh.name,
                    "warehouse_is_active": wh.is_active,
                    "batch_id": str(bal.batch_id),
                    "batch_code": batch_code_by_id.get(bal.batch_id, str(bal.batch_id)),
                    "on_hand": str(bal.on_hand),
                    "reserved": str(bal.reserved),
                    "available": str(bal.available),
                }
            )

    # Downstream Orders, Shipments & Partners (Distributor -> Dealer -> Consumer)
    orders_map: dict[uuid.UUID, dict[str, Any]] = {}
    distributors_map: dict[str, dict[str, Any]] = {}
    dealers_map: dict[str, dict[str, Any]] = {}
    consumers_map: dict[str, dict[str, Any]] = {}
    total_allocated_units = Decimal("0.000")

    if balance_ids:
        res_query = (
            select(StockReservation, InventoryBalance, OrderItem, Order)
            .join(InventoryBalance, InventoryBalance.id == StockReservation.balance_id)
            .join(OrderItem, OrderItem.id == StockReservation.order_item_id)
            .join(Order, Order.id == OrderItem.order_id)
            .options(joinedload(Order.customer).joinedload(User.role))
            .where(
                StockReservation.balance_id.in_(balance_ids),
                StockReservation.status != "released",
            )
        )
        if normalized_type == "order":
            res_query = res_query.where(Order.id == target_id)
        for res, bal, _item, order in db.execute(res_query).unique().all():
            qty_alloc = Decimal(str(res.quantity))
            total_allocated_units += qty_alloc
            b_code = batch_code_by_id.get(bal.batch_id, str(bal.batch_id))
            customer = order.customer
            c_role = customer.role.name.lower() if customer and customer.role else "consumer"
            c_name = customer.full_name if customer else (order.recipient_name or "Customer")
            c_email = customer.email if customer else None

            entry = orders_map.get(order.id)
            if entry is None:
                ships = db.scalars(select(Shipment).where(Shipment.order_id == order.id)).all()
                entry = {
                    "order_id": str(order.id),
                    "order_number": order.order_number,
                    "status": order.status,
                    "customer_id": str(order.customer_id) if order.customer_id else None,
                    "customer_name": c_name,
                    "customer_email": c_email,
                    "customer_role": c_role,
                    "recipient_name": order.recipient_name,
                    "shipping_city": order.shipping_city,
                    "shipping_postal_code": order.shipping_postal_code,
                    "quantity_allocated": Decimal("0.000"),
                    "batch_codes": set(),
                    "shipments": [
                        {
                            "shipment_number": s.shipment_number,
                            "carrier": s.carrier,
                            "tracking_ref": s.tracking_ref,
                            "status": s.status,
                        }
                        for s in ships
                    ],
                }
                orders_map[order.id] = entry

            entry["quantity_allocated"] += qty_alloc
            entry["batch_codes"].add(b_code)

            partner_key = str(order.customer_id or f"guest:{order.order_number}")
            target_bucket = (
                distributors_map
                if c_role == "distributor"
                else dealers_map if c_role == "dealer" else consumers_map
            )
            p_entry = target_bucket.get(partner_key)
            if p_entry is None:
                p_entry = {
                    "customer_id": str(order.customer_id) if order.customer_id else None,
                    "full_name": c_name,
                    "email": c_email,
                    "role_name": c_role,
                    "order_numbers": set(),
                    "batch_codes": set(),
                    "total_units": Decimal("0.000"),
                }
                target_bucket[partner_key] = p_entry
            p_entry["order_numbers"].add(order.order_number)
            p_entry["batch_codes"].add(b_code)
            p_entry["total_units"] += qty_alloc

    orders_list = [
        {
            **val,
            "quantity_allocated": str(val["quantity_allocated"].quantize(Decimal("0.001"))),
            "batch_codes": sorted(val["batch_codes"]),
        }
        for val in orders_map.values()
    ]

    def _serialize_partners(bucket: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
        out = []
        for p in bucket.values():
            out.append(
                {
                    "customer_id": p["customer_id"],
                    "full_name": p["full_name"],
                    "email": p["email"],
                    "role_name": p["role_name"],
                    "order_count": len(p["order_numbers"]),
                    "order_numbers": sorted(p["order_numbers"]),
                    "batch_codes": sorted(p["batch_codes"]),
                    "total_units": str(p["total_units"].quantize(Decimal("0.001"))),
                }
            )
        return sorted(out, key=lambda x: x["full_name"])

    distributors = _serialize_partners(distributors_map)
    dealers = _serialize_partners(dealers_map)
    consumers = _serialize_partners(consumers_map)

    lot_by_id = {lot.id: lot for lot in lots_rows}
    suppliers_data = [
        {
            "supplier_id": str(s.id),
            "code": s.code,
            "name": s.name,
            "contact_email": s.contact_email,
            "phone": s.phone,
        }
        for s in sorted(suppliers_rows, key=lambda x: x.code)
    ]
    raw_materials_data = [
        {
            "raw_material_id": str(rm.id),
            "code": rm.code,
            "name": rm.name,
            "unit": rm.unit,
        }
        for rm in sorted(raw_materials_map.values(), key=lambda x: x.code)
    ]
    lots_data = [
        {
            "material_lot_id": str(lot.id),
            "lot_code": lot.lot_code,
            "supplier_id": str(lot.supplier_id),
            "supplier_name": lot.supplier.name if lot.supplier else None,
            "raw_material_id": str(lot.raw_material_id),
            "raw_material_name": lot.raw_material.name if lot.raw_material else None,
            "quantity": str(lot.quantity),
            "received_on": lot.received_on.isoformat(),
            "expiry_date": lot.expiry_date.isoformat() if lot.expiry_date else None,
        }
        for lot in sorted(lots_rows, key=lambda x: x.lot_code)
    ]
    links_data = [
        {
            "batch_id": str(link.batch_id),
            "batch_code": batch_code_by_id.get(link.batch_id, str(link.batch_id)),
            "material_lot_id": str(link.material_lot_id),
            "lot_code": (
                lot_by_id[link.material_lot_id].lot_code
                if link.material_lot_id in lot_by_id
                else None
            ),
            "quantity_used": str(link.quantity_used),
        }
        for link in batch_links
    ]

    impact_summary = {
        "affected_suppliers_count": len(suppliers_data),
        "affected_material_lots_count": len(lots_data),
        "affected_batches_count": len(batches_data),
        "affected_warehouses_count": len({w["warehouse_id"] for w in warehouse_balances}),
        "warehouse_on_hand_units": str(total_wh_on_hand.quantize(Decimal("0.001"))),
        "warehouse_available_units": str(total_wh_available.quantize(Decimal("0.001"))),
        "affected_orders_count": len(orders_list),
        "allocated_order_units": str(total_allocated_units.quantize(Decimal("0.001"))),
        "affected_distributors_count": len(distributors),
        "affected_dealers_count": len(dealers),
        "affected_consumers_count": len(consumers),
    }

    return {
        "target_type": normalized_type,
        "target_id": target_id,
        "suppliers": suppliers_data,
        "raw_materials": raw_materials_data,
        "material_lots": lots_data,
        "batch_material_links": links_data,
        "production_batches": batches_data,
        "quality_records": quality_records,
        "warehouse_balances": warehouse_balances,
        "orders": orders_list,
        "distributors": distributors,
        "dealers": dealers,
        "consumers": consumers,
        "impact_summary": impact_summary,
    }


def _generate_recall_report_and_drafts(
    *,
    recall_code: str,
    title: str,
    reason: str,
    severity: str,
    lineage: dict[str, Any],
) -> tuple[str, list[dict[str, Any]]]:
    """Generate structured factual recall briefing and human-reviewable notification drafts."""
    impact = lineage["impact_summary"]
    batches_desc = (
        ", ".join(b["batch_code"] for b in lineage["production_batches"]) or "None linked"
    )
    lots_desc = ", ".join(m["lot_code"] for m in lineage["material_lots"]) or "None linked"
    suppliers_desc = ", ".join(s["name"] for s in lineage["suppliers"]) or "None linked"

    base_report = (
        f"Recall Investigation {recall_code} ({severity.upper()}): {title}.\n"
        f"Trigger Reason: {reason}\n"
        f"Upstream Scope: Suppliers [{suppliers_desc}] | Raw Material Lots [{lots_desc}].\n"
        f"Production Scope: {impact['affected_batches_count']} batch(es) [{batches_desc}].\n"
        f"Warehouse Exposure: {impact['warehouse_on_hand_units']} units on hand across "
        f"{impact['affected_warehouses_count']} warehouse(s) "
        f"({impact['warehouse_available_units']} available).\n"
        f"Downstream Exposure: {impact['affected_orders_count']} order(s) totaling "
        f"{impact['allocated_order_units']} units across "
        f"{impact['affected_distributors_count']} distributor(s), "
        f"{impact['affected_dealers_count']} dealer(s), and "
        f"{impact['affected_consumers_count']} consumer(s).\n"
        "Action Policy: All partner notices and batch quarantine holds remain in DRAFT until "
        "approved by an authorized Owner."
    )

    settings = get_settings()
    provider = (settings.llm_provider or "mock").strip().lower()
    api_key = (settings.llm_api_key or "").strip()
    if provider not in ("", "mock") and api_key and not api_key.startswith(("mock", "change-me")):
        adapter = get_llm_adapter()
        llm_summary = adapter.generate(
            "Summarize this spice supply-chain recall investigation briefing in 3 concise factual "
            "bullet points without altering any batch codes or quantities:\n\n" + base_report,
            temperature=0.1,
        )
        if llm_summary and "temporarily unavailable" not in llm_summary.lower():
            base_report = f"{base_report}\n\nAI Briefing:\n{llm_summary}"

    drafts: list[dict[str, Any]] = []
    all_partners = [
        *lineage["distributors"],
        *lineage["dealers"],
        *lineage["consumers"],
    ]
    for partner in all_partners:
        rec_id = partner.get("customer_id") or partner.get("email") or partner["full_name"]
        role = partner["role_name"]
        orders_txt = ", ".join(partner["order_numbers"])
        batches_txt = ", ".join(partner["batch_codes"])
        drafts.append(
            {
                "recipient_id": str(rec_id),
                "recipient_name": partner["full_name"],
                "recipient_role": role,
                "contact_email": partner.get("email"),
                "channel": "email_and_portal_notice",
                "subject": f"[{severity.upper()}] Precautionary Batch Hold Notice — {recall_code}",
                "message_body": (
                    f"Dear {partner['full_name']}, please hold and segregate units from "
                    f"Yashoda Masale batch(es) {batches_txt} associated with order(s) {orders_txt} "
                    f"({partner['total_units']} units). Reason: {reason}. "
                    "Our quality team will coordinate inspection and replacement."
                ),
                "approval_status": "draft",
            }
        )

    if Decimal(str(impact["warehouse_on_hand_units"])) > Decimal("0"):
        drafts.append(
            {
                "recipient_id": "internal:warehouse",
                "recipient_name": "Warehouse Operations Team",
                "recipient_role": "warehouse",
                "contact_email": None,
                "channel": "internal_quarantine_directive",
                "subject": f"Quarantine Hold Required ({recall_code}): Segregate {batches_desc}",
                "message_body": (
                    f"Immediately segregate {impact['warehouse_on_hand_units']} on-hand units "
                    f"across batch(es) {batches_desc} pending QC recall disposition ({reason})."
                ),
                "approval_status": "draft",
            }
        )

    return base_report, drafts


def _generate_recall_code() -> str:
    stamp = datetime.now(UTC).strftime("%Y%m%d")
    return f"REC-{stamp}-{uuid.uuid4().hex[:6].upper()}"


def create_recall_investigation(
    db: Session,
    *,
    trigger_type: str,
    trigger_id: uuid.UUID,
    reason: str,
    severity: str,
    actor_id: uuid.UUID,
    title: str | None = None,
) -> RecallInvestigation:
    """Create a DRAFT recall investigation with full trace graph and human-reviewable drafts."""
    lineage = build_traceability_lineage(db, target_type=trigger_type, target_id=trigger_id)
    recall_code = _generate_recall_code()
    effective_title = (
        title.strip()
        if title and title.strip()
        else f"Recall Investigation ({trigger_type.replace('_', ' ')})"
    )

    ai_report, notification_drafts = _generate_recall_report_and_drafts(
        recall_code=recall_code,
        title=effective_title,
        reason=reason.strip(),
        severity=severity,
        lineage=lineage,
    )

    trace_graph = {
        "suppliers": lineage["suppliers"],
        "raw_materials": lineage["raw_materials"],
        "material_lots": lineage["material_lots"],
        "batch_material_links": lineage["batch_material_links"],
        "production_batches": lineage["production_batches"],
        "quality_records": lineage["quality_records"],
        "warehouse_balances": lineage["warehouse_balances"],
        "orders": lineage["orders"],
        "distributors": lineage["distributors"],
        "dealers": lineage["dealers"],
        "consumers": lineage["consumers"],
    }

    row = RecallInvestigation(
        id=uuid.uuid4(),
        recall_code=recall_code,
        title=effective_title,
        trigger_type=trigger_type,
        trigger_id=str(trigger_id),
        reason=reason.strip(),
        severity=severity,
        status="draft",
        trace_graph=trace_graph,
        impact_summary=lineage["impact_summary"],
        ai_report=ai_report,
        notification_drafts=notification_drafts,
        created_by=actor_id,
    )
    db.add(row)
    db.flush()

    db.add(
        AIToolRun(
            user_id=actor_id,
            tool="recall_investigation_draft",
            args={
                "trigger_type": trigger_type,
                "trigger_id": str(trigger_id),
                "severity": severity,
            },
            result={
                "recall_id": str(row.id),
                "recall_code": recall_code,
                "status": "draft",
                "affected_batches_count": lineage["impact_summary"]["affected_batches_count"],
                "notification_drafts_count": len(notification_drafts),
            },
            status="success",
        )
    )
    log_action(
        db,
        actor_id=actor_id,
        action="CREATE_RECALL_INVESTIGATION",
        entity="recall_investigations",
        entity_id=row.id,
        before=None,
        after={
            "recall_code": recall_code,
            "trigger_type": trigger_type,
            "trigger_id": str(trigger_id),
            "status": "draft",
            "impact_summary": lineage["impact_summary"],
        },
    )
    db.commit()
    db.refresh(row)
    return row


def list_recall_investigations(
    db: Session, *, limit: int = 50, offset: int = 0
) -> list[RecallInvestigation]:
    return list(
        db.scalars(
            select(RecallInvestigation)
            .order_by(desc(RecallInvestigation.created_at))
            .limit(limit)
            .offset(offset)
        ).all()
    )


def get_recall_investigation(db: Session, recall_id: uuid.UUID) -> RecallInvestigation:
    row = db.get(RecallInvestigation, recall_id)
    if row is None:
        raise AppError("RECALL_NOT_FOUND", f"Recall investigation '{recall_id}' not found.", 404)
    return row


def approve_recall_investigation(
    db: Session,
    *,
    recall_id: uuid.UUID,
    actor_id: uuid.UUID,
    approve_notifications: bool = True,
    selected_recipient_ids: list[str] | None = None,
    hold_affected_batches: bool = False,
    approval_notes: str | None = None,
    edited_drafts: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Owner human approval of recall notification drafts and optional quarantine batch hold."""
    row = db.scalar(
        select(RecallInvestigation).where(RecallInvestigation.id == recall_id).with_for_update()
    )
    if row is None:
        raise AppError("RECALL_NOT_FOUND", f"Recall investigation '{recall_id}' not found.", 404)
    if row.status != "draft":
        raise AppError(
            "RECALL_ALREADY_PROCESSED",
            f"Recall '{row.recall_code}' is already '{row.status}'.",
            400,
        )

    edits_by_id = {str(d["recipient_id"]): d for d in (edited_drafts or [])}
    selected_set = set(selected_recipient_ids) if selected_recipient_ids is not None else None

    updated_drafts: list[dict[str, Any]] = []
    approved_count = 0
    for draft in row.notification_drafts or []:
        copy = dict(draft)
        rid = str(copy.get("recipient_id"))
        if rid in edits_by_id:
            if edits_by_id[rid].get("subject"):
                copy["subject"] = edits_by_id[rid]["subject"]
            if edits_by_id[rid].get("message_body"):
                copy["message_body"] = edits_by_id[rid]["message_body"]

        if approve_notifications and (selected_set is None or rid in selected_set):
            copy["approval_status"] = "approved"
            approved_count += 1
        else:
            copy["approval_status"] = "skipped"
        updated_drafts.append(copy)

    held_batches: list[str] = []
    if hold_affected_batches:
        for batch_info in (row.trace_graph or {}).get("production_batches", []):
            b_uuid = uuid.UUID(str(batch_info["batch_id"]))
            batch_obj = db.get(ProductionBatch, b_uuid)
            if batch_obj is not None and batch_obj.status == "released":
                production_service.advance_batch(
                    db,
                    batch_id=batch_obj.id,
                    to_status="on_hold",
                    actor_id=actor_id,
                    notes=f"Quarantine hold approved under recall {row.recall_code}",
                    commit=False,
                )
                held_batches.append(batch_obj.batch_code)

    old_status = row.status
    row.notification_drafts = updated_drafts
    row.status = "approved"
    row.approved_by = actor_id
    row.approved_at = datetime.now(UTC)
    row.approval_notes = approval_notes

    log_action(
        db,
        actor_id=actor_id,
        action="RECALL_APPROVED",
        entity="recall_investigations",
        entity_id=row.id,
        before={"status": old_status},
        after={
            "status": "approved",
            "approved_notification_count": approved_count,
            "held_batch_codes": held_batches,
            "approval_notes": approval_notes,
        },
    )
    db.commit()
    db.refresh(row)
    return {
        "recall": row,
        "approved_notification_count": approved_count,
        "held_batch_codes": held_batches,
    }


def reject_recall_investigation(
    db: Session,
    *,
    recall_id: uuid.UUID,
    actor_id: uuid.UUID,
    reason: str | None = None,
) -> RecallInvestigation:
    """Reject/cancel a recall draft without approving notifications or placing holds."""
    row = db.scalar(
        select(RecallInvestigation).where(RecallInvestigation.id == recall_id).with_for_update()
    )
    if row is None:
        raise AppError("RECALL_NOT_FOUND", f"Recall investigation '{recall_id}' not found.", 404)
    if row.status != "draft":
        raise AppError(
            "RECALL_ALREADY_PROCESSED",
            f"Recall '{row.recall_code}' is already '{row.status}'.",
            400,
        )

    row.status = "cancelled"
    row.approval_notes = reason
    row.approved_by = actor_id
    row.approved_at = datetime.now(UTC)

    log_action(
        db,
        actor_id=actor_id,
        action="RECALL_CANCELLED",
        entity="recall_investigations",
        entity_id=row.id,
        before={"status": "draft"},
        after={"status": "cancelled", "reason": reason},
    )
    db.commit()
    db.refresh(row)
    return row
