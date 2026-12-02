"""Whitelisted AI Tools Engine (Rules 60, 61, 62, 65).

Enforces:
- Rule 60: Model never writes SQL. Whitelisted function calls only.
- Rule 61: Run strictly with logged-in user's permissions (RBAC).
- Rule 62: Mutations create DRAFT status pending human confirmation.
- Rule 65: Every tool execution is logged to `ai_tool_runs`.
"""

import uuid
from datetime import date
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, Field, model_validator
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.ai.models import AIToolRun, OrderDraft
from app.analytics import service as analytics_service
from app.auth.models import User
from app.catalog import repository as catalog_repo
from app.catalog.models import Product, ProductVariant
from app.catalog.service import resolve_price_list_name_for_role
from app.core.errors import AppError
from app.inventory.models import (
    InventoryBalance,
    Order,
    OrderItem,
    ProductionBatch,
    Warehouse,
)


class ToolPermissionError(AppError):
    """Raised when the user's role is not authorized for a tool."""

    def __init__(self, message: str) -> None:
        super().__init__(code="TOOL_FORBIDDEN", message=message, status_code=403)


class ToolArgumentError(AppError):
    """Raised when tool arguments fail validation."""

    def __init__(self, message: str) -> None:
        super().__init__(code="TOOL_INVALID_ARGS", message=message, status_code=400)


# Whitelisted tool role permissions (Rule 61)
TOOL_PERMISSIONS: dict[str, list[str]] = {
    "check_stock": ["owner", "factory", "warehouse", "distributor", "dealer"],
    "get_sales_summary": ["owner"],
    "get_slow_movers": ["owner"],
    "get_dealer_history": ["owner", "dealer", "distributor"],
    "create_order_draft": ["owner", "dealer", "distributor"],
}


# Argument schemas for strict validation
class CheckStockArgs(BaseModel):
    variant_id: uuid.UUID | None = None
    sku: str | None = None


class SalesSummaryArgs(BaseModel):
    period: str = Field(
        default="last_30_days", pattern="^(last_7_days|last_30_days|last_90_days|all_time)$"
    )
    group_by: str = Field(default="variant", pattern="^(variant|product|category)$")


class SlowMoversArgs(BaseModel):
    threshold_days: int = Field(default=30, ge=1, le=365)


class DealerHistoryArgs(BaseModel):
    dealer_id: uuid.UUID | None = None
    limit: int = Field(default=10, ge=1, le=100)


class OrderDraftItem(BaseModel):
    variant_id: uuid.UUID | None = None
    sku: str | None = None
    quantity: Decimal = Field(gt=Decimal("0"), le=Decimal("10000"))
    reason: str | None = None

    @model_validator(mode="after")
    def require_variant_identifier(self) -> "OrderDraftItem":
        if self.variant_id is None and not (self.sku and self.sku.strip()):
            raise ValueError("Either variant_id or sku must be provided.")
        return self


class CreateOrderDraftArgs(BaseModel):
    items: list[OrderDraftItem] = Field(default_factory=list)
    notes: str | None = None


def get_available_stock_map(
    db: Session, variant_ids: list[uuid.UUID] | None = None
) -> dict[uuid.UUID, Decimal]:
    """Return available stock per variant across released, non-expired, active-warehouse stock."""
    today = date.today()
    eligible_avail = case(
        (
            (ProductionBatch.status == "released")
            & (ProductionBatch.expiry_date >= today)
            & (Warehouse.is_active.is_(True)),
            InventoryBalance.on_hand - InventoryBalance.reserved,
        ),
        else_=Decimal("0"),
    )
    stmt = (
        select(
            ProductionBatch.variant_id,
            func.coalesce(func.sum(eligible_avail), Decimal("0")).label("total_available"),
        )
        .join(InventoryBalance, InventoryBalance.batch_id == ProductionBatch.id)
        .join(Warehouse, Warehouse.id == InventoryBalance.warehouse_id)
        .group_by(ProductionBatch.variant_id)
    )
    if variant_ids:
        stmt = stmt.where(ProductionBatch.variant_id.in_(variant_ids))
    rows = db.execute(stmt).all()
    return {row.variant_id: Decimal(str(row.total_available)) for row in rows}


_get_available_stock_map = get_available_stock_map


# Tool Implementations
def tool_check_stock(db: Session, user: User, args: dict[str, Any]) -> dict[str, Any]:
    """Check total available inventory for a variant across active warehouses (B1, B2)."""
    validated = CheckStockArgs(**args)
    today = date.today()
    eligible_avail = case(
        (
            (ProductionBatch.status == "released")
            & (ProductionBatch.expiry_date >= today)
            & (Warehouse.is_active.is_(True)),
            InventoryBalance.on_hand - InventoryBalance.reserved,
        ),
        else_=Decimal("0"),
    )
    query = (
        select(
            ProductVariant.id,
            ProductVariant.sku,
            Product.name.label("product_name"),
            ProductVariant.pack_size_g,
            func.coalesce(func.sum(eligible_avail), Decimal("0")).label("total_available"),
        )
        .join(Product, Product.id == ProductVariant.product_id)
        .outerjoin(ProductionBatch, ProductionBatch.variant_id == ProductVariant.id)
        .outerjoin(InventoryBalance, InventoryBalance.batch_id == ProductionBatch.id)
        .outerjoin(Warehouse, Warehouse.id == InventoryBalance.warehouse_id)
        .group_by(ProductVariant.id, ProductVariant.sku, Product.name, ProductVariant.pack_size_g)
    )

    if validated.variant_id:
        query = query.where(ProductVariant.id == validated.variant_id)
    elif validated.sku:
        query = query.where(ProductVariant.sku == validated.sku)

    rows = db.execute(query).all()
    results = [
        {
            "variant_id": str(r.id),
            "sku": r.sku,
            "product_name": r.product_name,
            "pack_size_g": r.pack_size_g,
            "available_stock": str(r.total_available),
        }
        for r in rows
    ]
    return {"stock": results, "count": len(results)}


def tool_get_sales_summary(db: Session, user: User, args: dict[str, Any]) -> dict[str, Any]:
    """Owner only: Summarize total ordered quantities and revenue via analytics service."""
    user_role = user.role.name if user.role else ""
    if user_role != "owner":
        raise ToolPermissionError("Only owners may access aggregate sales summaries.")

    validated = SalesSummaryArgs(**args)
    summary = analytics_service.get_sales_summary(
        db,
        period=validated.period,
        group_by=validated.group_by,
    )

    items: list[dict[str, Any]] = []
    for group in summary["groups"]:
        if validated.group_by == "product":
            items.append(
                {
                    "product_name": group["group_key"],
                    "total_sold_quantity": str(group["units_sold"]),
                    "revenue": str(group["revenue"]),
                }
            )
        elif validated.group_by == "category":
            items.append(
                {
                    "category_name": group["group_key"],
                    "total_sold_quantity": str(group["units_sold"]),
                    "revenue": str(group["revenue"]),
                }
            )
        else:
            items.append(
                {
                    "sku": group["group_key"],
                    "product_name": group["label"],
                    "total_sold_quantity": str(group["units_sold"]),
                    "revenue": str(group["revenue"]),
                }
            )

    return {
        "period": validated.period,
        "group_by": validated.group_by,
        "sales": items,
        "total_revenue": str(summary["total_revenue"]),
        "total_units_sold": str(summary["total_units_sold"]),
    }


def tool_get_slow_movers(db: Session, user: User, args: dict[str, Any]) -> dict[str, Any]:
    """Owner only: Find released, unexpired warehouse batches with no recent sales (B1, B2)."""
    user_role = user.role.name if user.role else ""
    if user_role != "owner":
        raise ToolPermissionError("Only owners may query slow-moving inventory analytics.")

    validated = SlowMoversArgs(**args)
    rows = analytics_service.get_slow_moving_batches(
        db,
        threshold_days=validated.threshold_days,
        limit=50,
    )
    slow_items = [
        {
            "batch_code": row["batch_code"],
            "sku": row["sku"],
            "product_name": row["product_name"],
            "available": str(row["available"]),
            "expiry_date": str(row["expiry_date"]),
            "warehouse": row["warehouse"],
        }
        for row in rows
    ]
    return {"threshold_days": validated.threshold_days, "slow_movers": slow_items}


def tool_get_dealer_history(db: Session, user: User, args: dict[str, Any]) -> dict[str, Any]:
    """Dealer/distributor sees own history; owner/warehouse can query any user."""
    user_role = user.role.name if user.role else ""
    validated = DealerHistoryArgs(**args)

    target_dealer_id = validated.dealer_id or user.id
    if user_role not in ("owner", "warehouse") and target_dealer_id != user.id:
        raise ToolPermissionError("Dealers may only view their own order history.")

    drafts = db.scalars(
        select(OrderDraft)
        .where(OrderDraft.customer_id == target_dealer_id)
        .order_by(OrderDraft.created_at.desc())
        .limit(validated.limit)
    ).all()

    placed_orders = list(
        db.scalars(
            select(Order)
            .options(selectinload(Order.items).joinedload(OrderItem.variant))
            .where(Order.customer_id == target_dealer_id)
            .order_by(Order.created_at.desc())
            .limit(validated.limit)
        ).all()
    )

    drafts_history = [
        {
            "draft_id": str(d.id),
            "status": d.status,
            "total_estimated": f"{d.total_estimated:.2f}",
            "items": d.items,
            "created_at": str(d.created_at),
        }
        for d in drafts
    ]
    recent_orders = [
        {
            "order_id": str(o.id),
            "order_number": o.order_number,
            "status": o.status,
            "total_amount": f"{o.total_amount:.2f}",
            "created_at": str(o.created_at),
            "items": [
                {
                    "variant_id": str(it.variant_id),
                    "sku": it.variant.sku if it.variant else None,
                    "quantity": str(it.quantity),
                    "unit_price": f"{it.unit_price_snapshot:.2f}",
                    "line_total": f"{it.line_total:.2f}",
                    "price_list_code": it.price_list_code,
                }
                for it in o.items
            ],
        }
        for o in placed_orders
    ]
    return {
        "dealer_id": str(target_dealer_id),
        "orders": drafts_history,
        "drafts": drafts_history,
        "recent_orders": recent_orders,
    }


def suggest_dealer_reorder_items(
    db: Session,
    user: User,
    lookback_orders: int = 5,
) -> dict[str, Any]:
    """Compute suggested reorder draft items from a user's recent non-cancelled orders."""
    recent_orders = list(
        db.scalars(
            select(Order)
            .options(selectinload(Order.items))
            .where(Order.customer_id == user.id, Order.status != "cancelled")
            .order_by(Order.created_at.desc())
            .limit(lookback_orders)
        ).all()
    )
    if not recent_orders:
        return {
            "orders_checked": 0,
            "items": [],
            "skipped": [],
            "notes": "",
            "message": (
                "No prior non-cancelled orders were found for your account to infer "
                "your usual monthly quantities. Please specify SKUs or quantities directly."
            ),
        }

    qty_sums: dict[uuid.UUID, Decimal] = {}
    order_counts: dict[uuid.UUID, int] = {}
    for order in recent_orders:
        seen_in_order: set[uuid.UUID] = set()
        for item in order.items:
            qty_sums[item.variant_id] = qty_sums.get(item.variant_id, Decimal("0")) + Decimal(
                str(item.quantity)
            )
            if item.variant_id not in seen_in_order:
                order_counts[item.variant_id] = order_counts.get(item.variant_id, 0) + 1
                seen_in_order.add(item.variant_id)

    role_name = user.role.name if user.role else None
    price_list_name = resolve_price_list_name_for_role(role_name)
    price_list = catalog_repo.get_price_list_by_name(db, price_list_name)
    stock_map = _get_available_stock_map(db, list(qty_sums.keys()))

    suggested_items: list[dict[str, Any]] = []
    skipped: list[dict[str, str]] = []

    for variant_id in sorted(qty_sums.keys(), key=str):
        variant = db.scalar(
            select(ProductVariant)
            .options(joinedload(ProductVariant.product))
            .where(ProductVariant.id == variant_id)
        )
        if (
            not variant
            or not variant.is_active
            or not variant.product
            or not variant.product.is_active
        ):
            skipped.append({"variant_id": str(variant_id), "reason": "inactive_or_missing"})
            continue
        if not price_list:
            skipped.append({"variant_id": str(variant_id), "reason": "price_list_missing"})
            continue
        unit_price = catalog_repo.get_latest_price_for_variant(db, price_list.id, variant.id)
        if unit_price is None:
            skipped.append(
                {"variant_id": str(variant_id), "sku": variant.sku, "reason": "no_active_price"}
            )
            continue

        avg_qty = (qty_sums[variant_id] / Decimal(str(order_counts[variant_id]))).quantize(
            Decimal("0.001")
        )
        if avg_qty == avg_qty.to_integral_value():
            qty_str = str(avg_qty.to_integral_value())
        else:
            qty_str = str(avg_qty.normalize())

        avail = stock_map.get(variant_id, Decimal("0"))
        avail_str = str(avail.quantize(Decimal("0.001")))
        stock_note = (
            f"{avail_str} units currently available in released non-expired stock."
            if avail > Decimal("0")
            else (
                "0.000 units currently available in released stock "
                "(order will await stock on approval)."
            )
        )
        suggested_items.append(
            {
                "variant_id": str(variant.id),
                "sku": variant.sku,
                "quantity": qty_str,
                "available_stock": avail_str,
                "reason": (
                    f"Average of {qty_str} across {order_counts[variant_id]} recent order(s); "
                    f"{stock_note}"
                ),
            }
        )

    if not suggested_items:
        return {
            "orders_checked": len(recent_orders),
            "items": [],
            "skipped": skipped,
            "notes": "",
            "message": (
                "Your previous orders contain no currently active and priced variants to reorder. "
                "Please choose active products from the catalogue."
            ),
        }

    return {
        "orders_checked": len(recent_orders),
        "items": suggested_items,
        "skipped": skipped,
        "notes": (
            f"Prepared from your last {len(recent_orders)} non-cancelled order(s) "
            f"using the {price_list_name} price list."
        ),
        "message": "Suggested reorder items computed from order history.",
    }


def tool_create_order_draft(db: Session, user: User, args: dict[str, Any]) -> dict[str, Any]:
    """Create a DRAFT order requiring human confirmation (Rule 62)."""
    user_role = user.role.name if user.role else ""
    if user_role not in ("owner", "dealer", "distributor", "consumer"):
        raise ToolPermissionError(
            f"Role '{user_role}' is not permitted to create customer order drafts."
        )

    validated = CreateOrderDraftArgs(**args)
    if not validated.items:
        raise ToolArgumentError("Order draft items cannot be empty.")

    # Resolve variant identifiers (UUID or SKU) and merge duplicate variant_id lines
    merged_quantities: dict[uuid.UUID, Decimal] = {}
    variant_cache: dict[uuid.UUID, ProductVariant] = {}
    reasons_by_variant: dict[uuid.UUID, str] = {}

    for item in validated.items:
        variant: ProductVariant | None = None
        if item.variant_id is not None:
            variant = db.scalar(
                select(ProductVariant)
                .join(Product, Product.id == ProductVariant.product_id)
                .where(ProductVariant.id == item.variant_id)
            )
            if not variant:
                raise ToolArgumentError(f"Variant '{item.variant_id}' not found.")
        elif item.sku is not None:
            sku_clean = item.sku.strip()
            variant = db.scalar(
                select(ProductVariant)
                .join(Product, Product.id == ProductVariant.product_id)
                .where(ProductVariant.sku == sku_clean)
            )
            if not variant:
                raise ToolArgumentError(f"Variant with SKU '{sku_clean}' not found.")

        assert variant is not None
        variant_cache[variant.id] = variant
        merged_quantities[variant.id] = (
            merged_quantities.get(variant.id, Decimal("0")) + item.quantity
        )
        if item.reason:
            reasons_by_variant[variant.id] = item.reason

    # Resolve price list name based on user's role (Rule B9)
    role_name = user.role.name if user.role else None
    price_list_name = resolve_price_list_name_for_role(role_name)
    price_list = catalog_repo.get_price_list_by_name(db, price_list_name)
    if not price_list:
        raise ToolArgumentError(f"Price list '{price_list_name}' not found.")

    stock_map = _get_available_stock_map(db, list(merged_quantities.keys()))
    items_data: list[dict[str, Any]] = []
    total = Decimal("0.00")

    for variant_id, qty in merged_quantities.items():
        variant = variant_cache[variant_id]

        if not variant.is_active or not variant.product.is_active:
            raise ToolArgumentError(f"Variant '{variant.sku}' is inactive.")
        if qty > Decimal("10000"):
            raise ToolArgumentError(
                f"Merged quantity for variant '{variant.sku}' cannot exceed 10,000."
            )

        unit_price = catalog_repo.get_latest_price_for_variant(db, price_list.id, variant.id)
        if unit_price is None:
            raise ToolArgumentError(
                f"Variant '{variant.sku}' has no active price in price list '{price_list_name}'."
            )

        line_total = (qty * unit_price).quantize(Decimal("0.01"))
        total += line_total
        avail_qty = stock_map.get(variant_id, Decimal("0")).quantize(Decimal("0.001"))
        item_entry: dict[str, Any] = {
            "variant_id": str(variant.id),
            "sku": variant.sku,
            "quantity": str(qty),
            "unit_price": f"{unit_price:.2f}",
            "line_total": f"{line_total:.2f}",
            "price_list_code": price_list_name,
            "available_stock": str(avail_qty),
        }
        if variant_id in reasons_by_variant:
            item_entry["reason"] = reasons_by_variant[variant_id]
        items_data.append(item_entry)

    draft = OrderDraft(
        customer_id=user.id,
        items=items_data,
        total_estimated=total,
        status="draft",
        created_by_ai=True,
        notes=validated.notes or "Draft prepared by Yashoda AI Agent",
    )
    db.add(draft)
    db.commit()

    return {
        "draft_id": str(draft.id),
        "status": "draft",
        "requires_human_approval": True,
        "total_estimated": f"{draft.total_estimated:.2f}",
        "items": items_data,
        "message": "Draft created. Please review and confirm to submit your order.",
    }


# Tool Dispatch Registry
WHITELISTED_TOOLS = {
    "check_stock": tool_check_stock,
    "get_sales_summary": tool_get_sales_summary,
    "get_slow_movers": tool_get_slow_movers,
    "get_dealer_history": tool_get_dealer_history,
    "create_order_draft": tool_create_order_draft,
}


def _to_json_safe(val: Any) -> Any:
    """Recursively convert UUIDs, Decimals, etc. to JSON-compatible primitives."""
    if isinstance(val, dict):
        return {str(k): _to_json_safe(v) for k, v in val.items()}
    if isinstance(val, list):
        return [_to_json_safe(v) for v in val]
    if isinstance(val, uuid.UUID | Decimal):
        return str(val)
    return val


def execute_tool(
    db: Session,
    user: User,
    tool_name: str,
    args: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Safely execute a whitelisted tool and log run to ai_tool_runs (Rules 60, 61, 65)."""
    raw_args = args or {}
    safe_args = _to_json_safe(raw_args)
    tool_func = WHITELISTED_TOOLS.get(tool_name)

    if not tool_func:
        # Log unknown tool attempt as denied
        log_entry = AIToolRun(
            user_id=user.id,
            tool=tool_name,
            args=safe_args,
            status="denied",
            error_message=f"Tool '{tool_name}' is not in the whitelist.",
        )
        db.add(log_entry)
        db.commit()
        allowed = list(WHITELISTED_TOOLS.keys())
        raise ToolArgumentError(f"Tool '{tool_name}' is not allowed. Whitelisted tools: {allowed}")

    try:
        result = tool_func(db, user, raw_args)
        log_entry = AIToolRun(
            user_id=user.id,
            tool=tool_name,
            args=safe_args,
            result=_to_json_safe(result),
            status="success",
        )
        db.add(log_entry)
        db.commit()
        return result
    except ToolPermissionError as e:
        log_entry = AIToolRun(
            user_id=user.id,
            tool=tool_name,
            args=safe_args,
            status="denied",
            error_message=str(e),
        )
        db.add(log_entry)
        db.commit()
        raise
    except Exception as e:
        db.rollback()
        log_entry = AIToolRun(
            user_id=user.id,
            tool=tool_name,
            args=safe_args,
            status="error",
            error_message=str(e),
        )
        db.add(log_entry)
        db.commit()
        raise
