"""Reorder recommendation and batch expiry risk engine (spec-pack/implementation.md Section 9).

Formulas:
- daily_demand = forecast_monthly_demand / 30.0
- lead_time_demand = daily_demand * lead_time_days
- safety_stock = daily_demand * safety_days
- reorder_point = lead_time_demand + safety_stock
- if available <= reorder_point: recommend_qty = target_cover_demand - available
"""

from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from typing import Any


@dataclass
class ReorderRecommendation:
    variant_id: str
    sku: str
    product_name: str
    available_stock: float
    monthly_forecast: float
    daily_demand: float
    lead_time_days: int
    safety_stock: float
    reorder_point: float
    reorder_needed: bool
    recommended_order_quantity: float


def compute_reorder_recommendation(
    variant_id: str,
    sku: str,
    product_name: str,
    available_stock: Decimal | float,
    monthly_forecast: Decimal | float,
    lead_time_days: int = 14,
    safety_days: int = 7,
    target_cover_days: int = 45,
) -> ReorderRecommendation:
    """Compute reorder recommendation with completely transparent visible inputs (Rule 129)."""
    avail = float(available_stock)
    forecast = max(1.0, float(monthly_forecast))

    daily_demand = forecast / 30.0
    lead_time_demand = daily_demand * lead_time_days
    safety_stock = daily_demand * safety_days
    reorder_point = lead_time_demand + safety_stock

    reorder_needed = avail <= reorder_point
    target_cover_demand = daily_demand * target_cover_days

    if reorder_needed:
        recommended_qty = max(0.0, round(target_cover_demand - avail, 1))
    else:
        recommended_qty = 0.0

    return ReorderRecommendation(
        variant_id=str(variant_id),
        sku=sku,
        product_name=product_name,
        available_stock=round(avail, 1),
        monthly_forecast=round(forecast, 1),
        daily_demand=round(daily_demand, 2),
        lead_time_days=lead_time_days,
        safety_stock=round(safety_stock, 1),
        reorder_point=round(reorder_point, 1),
        reorder_needed=reorder_needed,
        recommended_order_quantity=recommended_qty,
    )


def compute_batch_expiry_risk(
    batch_code: str,
    expiry_date: date,
    available_stock: Decimal | float,
    monthly_forecast: Decimal | float,
    reference_date: date | None = None,
) -> dict[str, Any]:
    """Flag batches likely to remain unsold before expiry and recommend action."""
    today = reference_date or date.today()
    avail = float(available_stock)
    forecast = max(1.0, float(monthly_forecast))

    days_until_expiry = (expiry_date - today).days
    daily_sales = forecast / 30.0
    projected_consumption = max(0.0, daily_sales * max(0, days_until_expiry))
    potential_unsold = max(0.0, avail - projected_consumption)

    if days_until_expiry <= 0:
        risk_level = "CRITICAL_EXPIRED"
        suggested_action = "QUARANTINE_AND_WRITE_OFF"
    elif potential_unsold > 0.3 * avail:
        risk_level = "HIGH"
        suggested_action = "PRIORITY_DISPATCH_AND_PROMOTION"
    elif potential_unsold > 0:
        risk_level = "MEDIUM"
        suggested_action = "MONITOR_AND_DISCOUNT_OFFER"
    else:
        risk_level = "LOW"
        suggested_action = "STANDARD_FEFO_ROTATION"

    return {
        "batch_code": batch_code,
        "expiry_date": str(expiry_date),
        "days_until_expiry": days_until_expiry,
        "available_stock": round(avail, 1),
        "projected_consumption_until_expiry": round(projected_consumption, 1),
        "estimated_unsold_quantity": round(potential_unsold, 1),
        "risk_level": risk_level,
        "suggested_action": suggested_action,
    }


def explain_reorder_decision(
    *,
    product_name: str,
    sku: str,
    available_stock: float,
    monthly_forecast: float,
    daily_demand: float,
    lead_time_days: int,
    safety_stock: float,
    reorder_point: float,
    reorder_needed: bool,
    recommended_order_quantity: float,
    forecast_source: str,
    earliest_expiry_date: date | None = None,
    expiring_stock_30d: float = 0.0,
    supplier_name: str | None = None,
) -> dict[str, Any]:
    """Build explainable 30-day demand summary, recommended action, and plain-language narrative."""
    shortfall_30d = max(0.0, round(monthly_forecast - available_stock, 1))
    if expiring_stock_30d > 0 and available_stock > reorder_point:
        recommended_action = "EXPIRY_PRIORITY_DISPATCH"
    elif reorder_needed and shortfall_30d > 0:
        recommended_action = "REORDER_IMMEDIATELY"
    elif reorder_needed:
        recommended_action = "REPLENISH_BUFFER"
    elif available_stock <= reorder_point * 1.25:
        recommended_action = "MONITOR_STOCK"
    else:
        recommended_action = "SUFFICIENT_STOCK"

    source_label = forecast_source.replace("_", " ")
    supplier_text = f"Primary linked supplier: {supplier_name}. " if supplier_name else ""
    expiry_text = (
        f"Earliest active released batch expires on {earliest_expiry_date.isoformat()}"
        + (
            f" ({expiring_stock_30d:.1f} units expiring within 30 days). "
            if expiring_stock_30d > 0
            else ". "
        )
        if earliest_expiry_date
        else "No active released stock is currently on hand. "
    )

    if reorder_needed:
        explanation = (
            f"{product_name} ({sku}) has {available_stock:.1f} available units against a "
            f"30-day predicted demand of {monthly_forecast:.1f} units ({daily_demand:.2f}/day, "
            f"source: {source_label}). With a {lead_time_days}-day supplier lead time and "
            f"{safety_stock:.1f} safety buffer units, stock is at or below the reorder point of "
            f"{reorder_point:.1f} units (30-day shortfall: {shortfall_30d:.1f} units). "
            f"{supplier_text}{expiry_text}"
            f"Recommended action: order {recommended_order_quantity:.1f} units "
            "to restore 45-day cover."
        )
    else:
        explanation = (
            f"{product_name} ({sku}) holds {available_stock:.1f} available units, covering the "
            f"30-day demand forecast of {monthly_forecast:.1f} units ({daily_demand:.2f}/day, "
            f"source: {source_label}) and staying above the {reorder_point:.1f}-unit reorder point "
            f"({lead_time_days}-day lead time + {safety_stock:.1f} safety buffer). "
            f"{supplier_text}{expiry_text}"
            f"Action: {recommended_action.replace('_', ' ').lower()}."
        )

    return {
        "predicted_monthly_demand": round(monthly_forecast, 1),
        "expected_shortfall": shortfall_30d,
        "recommended_action": recommended_action,
        "explanation": explanation,
    }
