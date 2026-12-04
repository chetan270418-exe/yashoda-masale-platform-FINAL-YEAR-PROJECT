"""Import the synthetic dataset package into the real SpiceChain schema.

The package in ``docs/synthetic-data`` ships CSV files only. Its import guide
asks the team to map the columns onto the real SQLAlchemy models before
anything is written to PostgreSQL; this script is that mapping.

Usage:
    python -m scripts.import_synthetic_data --package docs/synthetic-data

What it does, in foreign-key order:

    categories -> products -> variants -> price list items
    suppliers -> warehouses -> batches -> quality parameters / checks / decisions
    batches -> balances -> stock movements
    dealers -> users
    orders -> order items -> shipments -> shipment events -> invoices

Every primary key is a deterministic UUIDv5 derived from the package's own
identifier, so re-running the script maps to the same rows instead of
duplicating them. The script is idempotent: a row that already exists is
skipped, and nothing is ever deleted.

Every record it writes is synthetic demo data. It never touches a table it
does not own.

Inventory note: the balances and movements mirror the package's opening stock
only. Order lines are imported as historical records without synthesising the
matching stock movements, so the movement ledger stays consistent with the
balances it was generated from.
"""

import argparse
import csv
import random
import uuid
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from pathlib import Path

from sqlalchemy import select, update
from sqlalchemy.orm import Session, sessionmaker

from app.auth.models import Role, User
from app.auth.security import hash_password
from app.catalog.models import Category, PriceList, PriceListItem, Product, ProductVariant
from app.core.db import get_engine
from app.inventory.models import InventoryBalance, ProductionBatch, StockMovement, Warehouse
from app.orders.models import Invoice, Order, OrderItem, Shipment, ShipmentEvent
from app.procurement.models import MaterialLot, RawMaterial, Supplier
from app.production.models import ProductionPlan, QualityCheck, QualityDecision, QualityParameter
from app.traceability.models import BatchEvent

DEMO_PASSWORD = "Yashoda@2026"
DEALER_ROLE = "dealer"

# Every id column in this schema is a UUID string, so the package's readable
# identifiers are mapped onto deterministic UUIDv5 values. The namespace is
# fixed, which is what makes re-running this script safe.
NAMESPACE = uuid.UUID("6f1a4b52-9c3d-4e77-b0a1-8f2c5d9e7b40")


def uid(key: str) -> uuid.UUID:
    """Deterministic UUID for an external package identifier."""
    return uuid.uuid5(NAMESPACE, key)


# The seeded catalogue points its variants at local photography; the imported
# products cycle through the same local images so every card has a picture.
PRODUCT_IMAGES = [f"/images/products/product-{index:02d}.jpg" for index in range(1, 13)]

CARRIERS = ["Yashoda Logistics", "Maharashtra Roadways", "Sahyadri Freight", "Deccan Carriers"]

BATCH_STATUS = {"released": "released", "held": "on_hold", "rejected": "rejected"}
ORDER_STATUS = {
    "delivered": "delivered",
    "dispatched": "dispatched",
    "confirmed": "pending",
    "cancelled": "cancelled",
}
SHIPMENT_STATUS = {"dispatched": "in_transit", "delivered": "delivered"}


def read_csv(path: Path) -> list[dict]:
    if not path.exists():
        return []
    with path.open(newline="", encoding="utf-8-sig") as handle:
        return list(csv.DictReader(handle))


def parse_date(value: str | None) -> date | None:
    if not value:
        return None
    return date.fromisoformat(value[:10])


def parse_dt(value: str | None) -> datetime | None:
    if not value:
        return None
    text = value.replace("Z", "+00:00")
    try:
        parsed = datetime.fromisoformat(text)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=UTC)
    return parsed


def import_catalog(session: Session, package: Path) -> dict[str, str]:
    price_lists = {row.name: row for row in session.scalars(select(PriceList)).all()}
    for needed in ("MRP", "DEALER", "DISTRIBUTOR"):
        if needed not in price_lists:
            row = PriceList(name=needed, description=f"{needed.title()} price list")
            session.add(row)
            session.flush()
            price_lists[needed] = row

    categories: dict[str, str] = {}
    for row in read_csv(package / "products.csv"):
        name = row["category"].strip()
        if name in categories:
            continue
        existing = session.scalar(select(Category).where(Category.name == name))
        if existing is None:
            existing = Category(id=uid("CAT:" + name), name=name)
            session.add(existing)
            session.flush()
        categories[name] = existing.id

    variants: dict[str, str] = {}
    prices: list[dict] = []
    product_rows = read_csv(package / "products.csv")
    variant_rows = read_csv(package / "variants.csv")
    for row in variant_rows:
        variant_id = row["variant_id"]
        variants[variant_id] = uid("VAR:" + variant_id)
        if session.get(ProductVariant, variants[variant_id]) is not None:
            continue
        prices.append(
            {
                "id": uid("PLI:" + variant_id + ":MRP"),
                "price_list_id": price_lists["MRP"].id,
                "variant_id": variants[variant_id],
                "price": Decimal(row["list_price_inr"]),
            }
        )
        for list_name, factor in (("DEALER", "0.8"), ("DISTRIBUTOR", "0.71")):
            prices.append(
                {
                    "id": uid("PLI:" + variant_id + ":" + list_name),
                    "price_list_id": price_lists[list_name].id,
                    "variant_id": variants[variant_id],
                    "price": (Decimal(row["list_price_inr"]) * Decimal(factor)).quantize(
                        Decimal("0.01")
                    ),
                }
            )

    products: list[dict] = []
    for row in product_rows:
        product_id = uid("PRD:" + row["product_id"])
        if session.get(Product, product_id) is not None:
            continue
        products.append(
            {
                "id": product_id,
                "name": row["name"],
                "category_id": categories[row["category"].strip()],
                "description": row.get("description"),
                "is_active": row.get("is_active", "true").lower() == "true",
            }
        )
    session.flush()
    if products:
        session.execute(Product.__table__.insert(), products)

    product_rank = {
        row["product_id"]: rank
        for rank, row in enumerate(
            sorted(product_rows, key=lambda r: (r["name"].strip().lower(), r["product_id"]))
        )
    }
    variant_offset: dict[str, int] = {}

    variant_records: list[dict] = []
    variant_refreshes: list[dict] = []
    for row in variant_rows:
        variant_id = variants[row["variant_id"]]
        pid = row["product_id"]
        offset = variant_offset.get(pid, 0)
        variant_offset[pid] = offset + 1
        image = PRODUCT_IMAGES[(product_rank.get(pid, 0) + offset) % len(PRODUCT_IMAGES)]
        if session.get(ProductVariant, variant_id) is not None:
            # Keep the photography of an already imported variant current.
            variant_refreshes.append({"id": variant_id, "image_url": image})
            continue
        variant_records.append(
            {
                "id": variant_id,
                "product_id": uid("PRD:" + row["product_id"]),
                "sku": row["sku"],
                "pack_size_g": int(float(row["net_weight_g"])),
                "image_url": image,
                "is_active": row.get("is_active", "true").lower() == "true",
            }
        )
    session.flush()
    if variant_records:
        session.execute(ProductVariant.__table__.insert(), variant_records)
    if variant_refreshes:
        session.execute(update(ProductVariant), variant_refreshes)
    if prices:
        session.execute(PriceListItem.__table__.insert(), prices)
    return variants


def import_suppliers_and_warehouses(session: Session, package: Path) -> None:
    for row in read_csv(package / "suppliers.csv"):
        supplier_id = uid("SUP:" + row["supplier_id"])
        if session.get(Supplier, supplier_id) is not None:
            continue
        session.add(
            Supplier(
                id=supplier_id,
                code=row["supplier_id"],
                name=row["name"],
                contact_email=f"supplier{int(row['supplier_id'].split('-')[1]):02d}@yashoda-demo.com",
                phone=row.get("phone"),
                address=f"{row.get('city', '')}, {row.get('state', '')}".strip(", "),
                is_active=True,
            )
        )
    for row in read_csv(package / "warehouses.csv"):
        warehouse_id = uid("WH:" + row["warehouse_id"])
        if session.get(Warehouse, warehouse_id) is not None:
            continue
        session.add(
            Warehouse(
                id=warehouse_id,
                code=row["warehouse_id"],
                name=row["name"],
                is_primary=row.get("is_primary", "false").lower() == "true",
                is_active=True,
            )
        )
    session.flush()


def import_production(
    session: Session,
    package: Path,
    variants: dict[str, str],
    owner_id: str,
    warehouses: dict[str, str],
) -> dict[str, str]:
    batches = read_csv(package / "production_batches.csv")
    if not batches:
        return {}

    parameters = session.scalars(
        select(QualityParameter).where(QualityParameter.is_active.is_(True))
    ).all()
    if not parameters:
        for code, name, unit in (
            ("MOISTURE", "Moisture", "%"),
            ("ASH", "Ash content", "%"),
            ("CLEARANCE", "Volatile oil", "%"),
        ):
            row = QualityParameter(
                id=uid("QPARAM:" + code),
                code=code,
                name=name,
                unit=unit,
                is_placeholder=True,
                is_active=True,
            )
            session.add(row)
            parameters.append(row)
        session.flush()

    batch_rows: list[dict] = []
    event_rows: list[dict] = []
    check_rows: list[dict] = []
    decision_rows: list[dict] = []
    batch_ids: dict[str, str] = {}
    rng = random.Random(42)

    for row in batches:
        batch_id = uid("BAT:" + row["batch_id"])
        batch_ids[row["batch_id"]] = batch_id
        if session.get(ProductionBatch, batch_id) is not None:
            continue
        manufactured = parse_date(row.get("manufactured_on"))
        expires = parse_date(row.get("expires_on"))
        status = BATCH_STATUS.get(row.get("status", ""), "draft")
        batch_rows.append(
            {
                "id": batch_id,
                "variant_id": variants.get(row["variant_id"], uid("VAR:" + row["variant_id"])),
                "batch_code": row["batch_code"],
                "manufactured_at": manufactured,
                "expiry_date": expires,
                "status": status,
                "public_token": row.get("public_token"),
                "planned_qty": Decimal("120"),
                "actual_qty": Decimal("120"),
            }
        )

        base_at = datetime.combine(
            manufactured or date(2026, 1, 1), datetime.min.time(), tzinfo=UTC
        )
        events = [
            ("manufactured", "Batch produced and recorded in SpiceChain."),
            ("quality_checked", "Quality parameters checked and recorded."),
        ]
        if status == "released":
            events.append(("released", "Batch released for sale."))
            events.append(("qr_issued", "Public trace link issued for this batch."))
        elif status == "on_hold":
            events.append(("held", "Batch placed on hold."))
        else:
            events.append(("rejected", "Batch rejected at quality review."))
        for index, (event_type, text) in enumerate(events, start=1):
            event_rows.append(
                {
                    "id": uid(f"BEV:{row['batch_id']}:{index}"),
                    "batch_id": batch_id,
                    "event_type": event_type,
                    "event_at": base_at + timedelta(days=index - 1),
                    "public_text": text,
                }
            )

        parameter = parameters[rng.randrange(len(parameters))]
        check_rows.append(
            {
                "id": uid("QC:" + row["batch_id"]),
                "batch_id": batch_id,
                "parameter_id": parameter.id,
                "measured_value": Decimal(str(round(rng.uniform(0.4, 9.5), 2))),
                "passed": True,
                "checked_by": owner_id,
                "checked_at": base_at + timedelta(days=1),
                "notes": "Synthetic demo measurement.",
            }
        )
        decision_rows.append(
            {
                "id": uid("QD:" + row["batch_id"]),
                "batch_id": batch_id,
                "decision": {
                    "released": "released",
                    "on_hold": "on_hold",
                    "rejected": "rejected",
                }[status],
                "remarks": "Synthetic demo quality decision.",
                "decided_by": owner_id,
                "decided_at": base_at + timedelta(days=2),
            }
        )

    if batch_rows:
        session.execute(ProductionBatch.__table__.insert(), batch_rows)
    if event_rows:
        session.execute(BatchEvent.__table__.insert(), event_rows)
    if check_rows:
        session.execute(QualityCheck.__table__.insert(), check_rows)
    if decision_rows:
        session.execute(QualityDecision.__table__.insert(), decision_rows)
    return batch_ids


def import_inventory(
    session: Session,
    package: Path,
    batches: dict[str, str],
    warehouses: dict[str, str],
) -> dict[str, str]:
    balance_rows: list[dict] = []
    balance_ids: dict[str, str] = {}
    balance_by_batch: dict[str, str] = {}
    for row in read_csv(package / "inventory_balances.csv"):
        balance_id = uid("BAL:" + row["balance_id"])
        balance_ids[row["balance_id"]] = balance_id
        balance_by_batch[row["batch_id"]] = balance_id
        if session.get(InventoryBalance, balance_id) is not None:
            continue
        balance_rows.append(
            {
                "id": balance_id,
                "warehouse_id": warehouses.get(
                    row["warehouse_id"], uid("WH:" + row["warehouse_id"])
                ),
                "batch_id": batches.get(row["batch_id"], uid("BAT:" + row["batch_id"])),
                "on_hand": Decimal(row["on_hand_qty"]),
                "reserved": Decimal(row["reserved_qty"]),
            }
        )
    session.flush()
    if balance_rows:
        session.execute(InventoryBalance.__table__.insert(), balance_rows)

    movement_rows: list[dict] = []
    for row in read_csv(package / "stock_movements.csv"):
        movement_id = uid("MOV:" + row["movement_id"])
        if session.get(StockMovement, movement_id) is not None:
            continue
        movement_rows.append(
            {
                "id": movement_id,
                "warehouse_id": warehouses.get(
                    row["warehouse_id"], uid("WH:" + row["warehouse_id"])
                ),
                "batch_id": batches.get(row["batch_id"], uid("BAT:" + row["batch_id"])),
                "balance_id": balance_by_batch.get(row["batch_id"]),
                "movement_type": "receipt",
                "quantity": abs(Decimal(row["quantity_delta"])),
                "reference_type": row.get("reference_type", "seed"),
                "reference_id": row.get("reference_id", row["movement_id"]),
                "operation_key": f"seed:{row['movement_id']}",
                "notes": row.get("notes") or "Synthetic opening balance.",
                "created_at": parse_dt(row.get("occurred_at")) or datetime.now(UTC),
            }
        )
    if movement_rows:
        session.execute(StockMovement.__table__.insert(), movement_rows)
    return balance_ids


def import_dealers(session: Session, package: Path) -> dict[str, str]:
    role = session.scalar(select(Role).where(Role.name == DEALER_ROLE))
    if role is None:
        return {}
    shared_hash = hash_password(DEMO_PASSWORD)
    dealers: dict[str, str] = {}
    for row in read_csv(package / "dealers.csv"):
        dealer_id = uid("DLR:" + row["dealer_id"])
        dealers[row["dealer_id"]] = dealer_id
        if session.get(User, dealer_id) is not None:
            continue
        session.add(
            User(
                id=dealer_id,
                email=f"dealer{row['dealer_id'].split('-')[1]}@yashoda-demo.com",
                password_hash=shared_hash,
                full_name=row["business_name"],
                role_id=role.id,
                is_active=True,
            )
        )
    session.flush()
    return dealers


def import_orders(
    session: Session,
    package: Path,
    variants: dict[str, str],
    dealers: dict[str, str],
) -> None:
    order_csv = read_csv(package / "orders.csv")
    order_rows: list[dict] = []
    order_ids: dict[str, str] = {}
    for row in order_csv:
        order_id = uid("ORD:" + row["order_id"])
        order_ids[row["order_id"]] = order_id
        if session.get(Order, order_id) is not None:
            continue
        ordered_at = parse_dt(row.get("ordered_at")) or datetime.now(UTC)
        order_rows.append(
            {
                "id": order_id,
                "order_number": row["order_id"],
                "status": ORDER_STATUS.get(row.get("status", ""), "pending"),
                "created_at": ordered_at,
                "updated_at": ordered_at,
                "customer_id": dealers.get(row.get("dealer_id", "")),
                "order_type": "sales",
                "total_amount": Decimal(row.get("subtotal_inr", "0")),
                "currency": row.get("currency", "INR"),
            }
        )
    session.flush()
    if order_rows:
        session.execute(Order.__table__.insert(), order_rows)

    item_rows: list[dict] = []
    for row in read_csv(package / "order_items.csv"):
        item_id = uid("OI:" + row["order_item_id"])
        if session.get(OrderItem, item_id) is not None:
            continue
        item_rows.append(
            {
                "id": item_id,
                "order_id": order_ids.get(row["order_id"], uid("ORD:" + row["order_id"])),
                "variant_id": variants.get(row["variant_id"], uid("VAR:" + row["variant_id"])),
                "quantity": Decimal(row["quantity"]),
                "unit_price_snapshot": Decimal(row.get("unit_price_inr", "0")),
                "price_list_code": "MRP",
                "line_total": Decimal(row.get("line_total_inr", "0")),
            }
        )
    if item_rows:
        session.execute(OrderItem.__table__.insert(), item_rows)

    shipments: list[dict] = []
    invoices: list[dict] = []
    shipment_events: list[dict] = []
    for index, row in enumerate(order_csv):
        status = ORDER_STATUS.get(row.get("status", ""), "pending")
        if status not in SHIPMENT_STATUS:
            continue
        shipment_id = uid("SHP:" + row["order_id"])
        if session.get(Shipment, shipment_id) is not None:
            continue
        ordered_at = parse_dt(row.get("ordered_at")) or datetime.now(UTC)
        shipment_status = SHIPMENT_STATUS[status]
        shipments.append(
            {
                "id": shipment_id,
                "order_id": order_ids[row["order_id"]],
                "shipment_number": "SHP-" + row["order_id"],
                "carrier": CARRIERS[index % len(CARRIERS)],
                "tracking_ref": f"TRK{row['order_id'][-6:]}",
                "status": shipment_status,
                "dispatched_at": ordered_at + timedelta(days=1),
                "delivered_at": (
                    ordered_at + timedelta(days=3) if shipment_status == "delivered" else None
                ),
                "notes": "Synthetic demo shipment.",
                "created_at": ordered_at,
                "updated_at": ordered_at,
            }
        )
        shipment_events.append(
            {
                "id": uid(f"SEV:{row['order_id']}:1"),
                "shipment_id": shipment_id,
                "event_type": "manifested",
                "location": "Maharashtra",
                "description": "Shipment manifested at the warehouse.",
                "event_at": ordered_at + timedelta(days=1),
            }
        )
        shipment_events.append(
            {
                "id": uid(f"SEV:{row['order_id']}:2"),
                "shipment_id": shipment_id,
                "event_type": "dispatched",
                "location": "Maharashtra",
                "description": "Shipment dispatched and in transit.",
                "event_at": ordered_at + timedelta(days=1, hours=6),
            }
        )
        if shipment_status == "delivered":
            shipment_events.append(
                {
                    "id": uid(f"SEV:{row['order_id']}:3"),
                    "shipment_id": shipment_id,
                    "event_type": "delivered",
                    "location": "Maharashtra",
                    "description": "Shipment delivered.",
                    "event_at": ordered_at + timedelta(days=3),
                }
            )
        paid = shipment_status == "delivered"
        invoices.append(
            {
                "id": uid("INV:" + row["order_id"]),
                "order_id": order_ids[row["order_id"]],
                "customer_id": dealers.get(row.get("dealer_id", "")),
                "invoice_number": "INV-" + row["order_id"],
                "total_amount": Decimal(row.get("subtotal_inr", "0")),
                "currency": "INR",
                "payment_status": "paid" if paid else "unpaid",
                "payment_method": "UPI" if paid else None,
                "payment_reference": f"PAY-{row['order_id']}" if paid else None,
                "paid_at": ordered_at + timedelta(days=3) if paid else None,
                "notes": "Synthetic demo invoice.",
                "created_at": ordered_at,
                "updated_at": ordered_at,
            }
        )
    if shipments:
        session.execute(Shipment.__table__.insert(), shipments)
    if shipment_events:
        session.execute(ShipmentEvent.__table__.insert(), shipment_events)
    if invoices:
        session.execute(Invoice.__table__.insert(), invoices)


def import_procurement(
    session: Session,
    package: Path,
    owner_id: str,
    variants: dict[str, str],
) -> None:
    """Raw materials, material lots and production plans.

    The package ships suppliers and batches but no procurement or planning
    rows, so the factory screens would otherwise be empty. The lots are derived
    from the package's supplier list and the plans from its released batches.
    """
    materials = [
        ("TURMERIC", "Turmeric", "kg"),
        ("CHILLI", "Red Chilli", "kg"),
        ("CORIANDER", "Coriander", "kg"),
        ("CUMIN", "Cumin", "kg"),
        ("PEPPER", "Black Pepper", "kg"),
        ("CARDAMOM", "Cardamom", "kg"),
        ("CINNAMON", "Cinnamon", "kg"),
        ("CLOVE", "Clove", "kg"),
    ]
    material_ids: list[str] = []
    for code, name, unit in materials:
        material_id = uid("RM:" + code)
        material_ids.append(material_id)
        if session.get(RawMaterial, material_id) is not None:
            continue
        session.add(
            RawMaterial(
                id=material_id,
                code=code,
                name=name,
                unit=unit,
                is_active=True,
            )
        )
    session.flush()

    rng = random.Random(42)
    suppliers = read_csv(package / "suppliers.csv")
    lot_rows: list[dict] = []
    for index, row in enumerate(suppliers):
        supplier_id = uid("SUP:" + row["supplier_id"])
        lot_id = uid("LOT:" + row["supplier_id"])
        if session.get(MaterialLot, lot_id) is not None:
            continue
        received = date(2026, 7, 1) + timedelta(days=index * 3)
        lot_rows.append(
            {
                "id": lot_id,
                "lot_code": f"LOT-{row['supplier_id']}",
                "supplier_id": supplier_id,
                "raw_material_id": material_ids[index % len(material_ids)],
                "quantity": Decimal(rng.randint(120, 900)),
                "unit_cost": Decimal(str(round(rng.uniform(120, 460), 2))),
                "received_on": received,
                "expiry_date": received + timedelta(days=365),
                "is_active": True,
            }
        )
    if lot_rows:
        session.execute(MaterialLot.__table__.insert(), lot_rows)

    batches = read_csv(package / "production_batches.csv")
    plan_rows: list[dict] = []
    for row in batches:
        if row.get("status") != "released":
            continue
        plan_id = uid("PLAN:" + row["batch_id"])
        if session.get(ProductionPlan, plan_id) is not None:
            continue
        start = parse_date(row.get("manufactured_on")) or date(2026, 1, 1)
        plan_rows.append(
            {
                "id": plan_id,
                "plan_no": f"PLAN-{row['batch_code']}",
                "variant_id": variants.get(row["variant_id"], uid("VAR:" + row["variant_id"])),
                "planned_qty": Decimal("120"),
                "planned_start": start,
                "planned_end": start + timedelta(days=2),
                "status": "completed",
                "created_by": owner_id,
                "notes": "Synthetic demo production plan.",
            }
        )
    if plan_rows:
        session.execute(ProductionPlan.__table__.insert(), plan_rows)


def import_synthetic_data(session: Session, package: Path) -> None:
    owner = session.scalar(select(User).where(User.email.like("owner@%")))
    if owner is None:
        raise SystemExit("No owner account found. Run scripts/seed_demo_users.py first.")

    variants = import_catalog(session, package)
    import_suppliers_and_warehouses(session, package)
    warehouses = {
        row["warehouse_id"]: uid("WH:" + row["warehouse_id"])
        for row in read_csv(package / "warehouses.csv")
    }
    batches = import_production(session, package, variants, str(owner.id), warehouses)
    import_inventory(session, package, batches, warehouses)
    import_procurement(session, package, str(owner.id), variants)
    dealers = import_dealers(session, package)
    import_orders(session, package, variants, dealers)
    session.commit()


def main() -> None:
    parser = argparse.ArgumentParser(description="Import the synthetic dataset package.")
    parser.add_argument(
        "--package",
        default="docs/synthetic-data",
        help="Path to the synthetic dataset package (default: docs/synthetic-data).",
    )
    args = parser.parse_args()

    package = Path(args.package)
    if not package.exists():
        raise SystemExit(f"Package folder not found: {package}")

    engine = get_engine()
    with sessionmaker(bind=engine)() as session:
        print(f"Importing synthetic dataset from {package} …")
        import_synthetic_data(session, package)
        print("Done.")
        for label, model in (
            ("products", Product),
            ("variants", ProductVariant),
            ("batches", ProductionBatch),
            ("balances", InventoryBalance),
            ("users", User),
            ("orders", Order),
            ("order items", OrderItem),
            ("shipments", Shipment),
            ("invoices", Invoice),
        ):
            print(f"  {label:14} {session.query(model).count()}")


if __name__ == "__main__":
    main()
