"""FastAPI endpoints for AI subsystem: Chat (RAG), Agent, Drafts, Forecasts, Reorder, and Audits."""

import uuid
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session, joinedload

from app.ai.forecasting.engine import ForecastingPipeline
from app.ai.forecasting.generator import generate_synthetic_history
from app.ai.forecasting.reorder import (
    compute_batch_expiry_risk,
    compute_reorder_recommendation,
    explain_reorder_decision,
)
from app.ai.llm_adapter import get_llm_adapter
from app.ai.models import AIToolRun, ForecastEvaluation, OrderDraft, SalesForecast
from app.ai.rag.service import answer_rag_query
from app.ai.schemas import (
    AgentQueryRequest,
    AgentQueryResponse,
    BatchExpiryRiskItem,
    BatchExpiryRiskResponse,
    ChatRequest,
    ChatResponse,
    DraftApprovalResponse,
    ForecastEvaluationItem,
    ForecastPointItem,
    OrderDraftRead,
    OrderDraftRejectRequest,
    OrderDraftUpdateRequest,
    ReorderRecommendationItem,
    ToolRunLogItem,
    VariantForecastSeriesResponse,
)
from app.ai.tools import (
    TOOL_PERMISSIONS,
    ToolArgumentError,
    ToolPermissionError,
    execute_tool,
    get_available_stock_map,
    suggest_dealer_reorder_items,
)
from app.audit.service import log_action
from app.auth.dependencies import get_current_user, require_roles
from app.auth.models import User
from app.catalog import repository as catalog_repo
from app.catalog.models import Product, ProductVariant
from app.catalog.service import resolve_price_list_name_for_role
from app.core.db import get_db
from app.core.errors import AppError
from app.core.rate_limit import RateLimiter
from app.inventory.models import (
    InventoryBalance,
    Order,
    OrderItem,
    ProductionBatch,
    Warehouse,
)

router = APIRouter(prefix="/api/v1/ai", tags=["ai"])

# Reusable role singletons
require_ai_staff = require_roles("owner", "warehouse", "factory")
require_ai_owner = require_roles("owner")

# Rate limiters (20 req/60s for chat, 30 req/60s for agent query)
ai_chat_rate_limiter = RateLimiter(max_requests=20, window_seconds=60, name="ai_chat")
ai_agent_rate_limiter = RateLimiter(max_requests=30, window_seconds=60, name="ai_agent")


def _resolve_monthly_forecast(db: Session, variant: ProductVariant) -> tuple[float, str]:
    """Resolve monthly forecast demand for a variant with transparent source attribution.

    Priority:
    1. Stored SalesForecast for 'seasonal_naive' (Decision D-028).
    2. Recent 30-day non-cancelled order quantity for the variant.
    3. Deterministic seasonal_naive baseline from synthetic history for the variant SKU.
    """
    stored = db.scalar(
        select(SalesForecast)
        .where(
            SalesForecast.variant_id == variant.id,
            SalesForecast.model == "seasonal_naive",
        )
        .order_by(desc(SalesForecast.created_at), desc(SalesForecast.period))
        .limit(1)
    )
    if stored is not None and stored.predicted_quantity > Decimal("0"):
        return float(stored.predicted_quantity), "stored_sales_forecast"

    cutoff = datetime.now(UTC) - timedelta(days=30)
    recent_qty = db.scalar(
        select(func.coalesce(func.sum(OrderItem.quantity), Decimal("0")))
        .select_from(OrderItem)
        .join(Order, Order.id == OrderItem.order_id)
        .where(
            OrderItem.variant_id == variant.id,
            Order.status != "cancelled",
            Order.created_at >= cutoff,
        )
    ) or Decimal("0")
    if recent_qty > Decimal("0"):
        return float(recent_qty), "recent_30d_orders"

    history = generate_synthetic_history(variant_sku=variant.sku, base_demand=500.0)
    pipeline = ForecastingPipeline(history)
    eval_result = pipeline.run_evaluations()
    sn_preds = eval_result["models"]["seasonal_naive"]["predictions"]
    avg_pred = round(sum(sn_preds) / len(sn_preds), 1) if sn_preds else 500.0
    return avg_pred, "synthetic_seasonal_naive"


@router.post("/chat", response_model=ChatResponse, dependencies=[Depends(ai_chat_rate_limiter)])
def chat_with_rag(
    request: ChatRequest,
) -> ChatResponse:
    """Public / Customer RAG assistant with source citations (Rules 63, 64)."""
    result = answer_rag_query(request.query)
    return ChatResponse(
        answer=result["answer"],
        sources=result["sources"],
        cited_sources=result.get("cited_sources", []),
        invalid_citations=result.get("invalid_citations", 0),
    )


@router.post(
    "/agent/query",
    response_model=AgentQueryResponse,
    dependencies=[Depends(ai_agent_rate_limiter)],
)
def execute_agent_query(
    request: AgentQueryRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> AgentQueryResponse:
    """Execute natural language query via whitelisted tools (Rules 60, 61, 65)."""
    llm = get_llm_adapter()
    prompt = (
        f"User role: {current_user.role.name if current_user.role else 'consumer'}\n"
        f"User request: {request.prompt}\n\n"
        "Available whitelisted tools:\n"
        "- check_stock(sku: str | None)\n"
        "- get_sales_summary(period: str, group_by: str) [owner only]\n"
        "- get_slow_movers(threshold_days: int) [owner only]\n"
        "- get_dealer_history(dealer_id: UUID | None) [dealer sees own, owner sees all]\n"
        "- create_order_draft(items: list) [creates draft requiring confirmation]\n\n"
        "Decide which tool to invoke. Output a JSON object with keys 'tool' and 'arguments'."
    )
    decision = llm.generate_json(prompt)
    if not isinstance(decision, dict):
        decision = {}

    tool_name = decision.get("tool")
    raw_arguments = decision.get("arguments")

    if not tool_name:
        # Fallback to direct conversational response (reuse answer if already provided)
        direct_answer = decision.get("answer")
        if isinstance(direct_answer, str) and direct_answer.strip():
            text = direct_answer.strip()
        else:
            text = llm.generate(request.prompt)
        return AgentQueryResponse(message=text, tool_used=None, result=None)

    if raw_arguments is None:
        arguments: dict[str, object] = {}
    elif not isinstance(raw_arguments, dict):
        err_msg = "Tool arguments must be a JSON object."
        db.add(
            AIToolRun(
                user_id=current_user.id,
                tool=str(tool_name),
                args={"raw": str(raw_arguments)},
                status="error",
                error_message=err_msg,
            )
        )
        db.commit()
        raise ToolArgumentError(err_msg)
    else:
        arguments = raw_arguments

    # Safely execute whitelisted tool with user permissions and automatic audit logging
    user_role = current_user.role.name if current_user.role else ""
    if tool_name == "create_order_draft" and not arguments.get("items"):
        if user_role not in TOOL_PERMISSIONS.get("create_order_draft", []):
            err_msg = (
                "Auto-reorder order drafts are only available for dealer, distributor, "
                "and owner accounts."
            )
            db.add(
                AIToolRun(
                    user_id=current_user.id,
                    tool=tool_name,
                    args=arguments,
                    status="denied",
                    error_message=err_msg,
                )
            )
            db.commit()
            raise ToolPermissionError(err_msg)
        suggestion = suggest_dealer_reorder_items(db, current_user)
        if not suggestion["items"]:
            return AgentQueryResponse(
                message=suggestion["message"],
                tool_used=None,
                result={
                    "orders_checked": suggestion["orders_checked"],
                    "draft_created": False,
                    "skipped": suggestion["skipped"],
                },
            )
        arguments = {
            **arguments,
            "items": suggestion["items"],
            "notes": arguments.get("notes") or suggestion["notes"],
        }
        tool_result = execute_tool(db=db, user=current_user, tool_name=tool_name, args=arguments)
        tool_result["data_used"] = {
            "orders_checked": suggestion["orders_checked"],
            "skipped": suggestion["skipped"],
        }
        return AgentQueryResponse(
            message=f"Executed tool '{tool_name}' successfully.",
            tool_used=tool_name,
            result=tool_result,
        )

    tool_result = execute_tool(db=db, user=current_user, tool_name=tool_name, args=arguments)
    return AgentQueryResponse(
        message=f"Executed tool '{tool_name}' successfully.",
        tool_used=tool_name,
        result=tool_result,
    )


@router.get("/drafts", response_model=list[OrderDraftRead])
def list_order_drafts(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    status: Literal["draft", "approved", "rejected"] | None = Query(None),
    customer_id: uuid.UUID | None = Query(None, description="Owner-only customer UUID filter"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
) -> list[OrderDraftRead]:
    """List AI order drafts scoped to caller (owners see all; customers see own)."""
    user_role = current_user.role.name if current_user.role else ""
    stmt = select(OrderDraft)
    if user_role == "owner":
        if customer_id is not None:
            stmt = stmt.where(OrderDraft.customer_id == customer_id)
    else:
        if customer_id is not None and customer_id != current_user.id:
            raise AppError(
                code="FORBIDDEN",
                message="You may only view your own order drafts.",
                status_code=403,
            )
        stmt = stmt.where(OrderDraft.customer_id == current_user.id)

    if status is not None:
        stmt = stmt.where(OrderDraft.status == status)

    drafts = db.scalars(
        stmt.order_by(desc(OrderDraft.created_at), desc(OrderDraft.id)).limit(limit).offset(offset)
    ).all()
    return [OrderDraftRead.model_validate(d) for d in drafts]


@router.get("/drafts/{draft_id}", response_model=OrderDraftRead)
def get_order_draft(
    draft_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> OrderDraftRead:
    """Retrieve a single AI order draft with ownership verification."""
    draft = db.get(OrderDraft, draft_id)
    if not draft:
        raise AppError(code="DRAFT_NOT_FOUND", message="Order draft not found.", status_code=404)

    user_role = current_user.role.name if current_user.role else ""
    if user_role != "owner" and draft.customer_id != current_user.id:
        raise AppError(
            code="FORBIDDEN", message="You do not own this order draft.", status_code=403
        )
    return OrderDraftRead.model_validate(draft)


@router.patch("/drafts/{draft_id}", response_model=OrderDraftRead)
def update_order_draft(
    draft_id: uuid.UUID,
    body: OrderDraftUpdateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> OrderDraftRead:
    """Edit quantities/items or notes of a pending draft with server-side repricing (B8, B9)."""
    draft = db.scalar(select(OrderDraft).where(OrderDraft.id == draft_id).with_for_update())
    if not draft:
        raise AppError(code="DRAFT_NOT_FOUND", message="Order draft not found.", status_code=404)

    user_role = current_user.role.name if current_user.role else ""
    if user_role != "owner" and draft.customer_id != current_user.id:
        raise AppError(
            code="FORBIDDEN", message="You do not own this order draft.", status_code=403
        )

    if draft.status != "draft":
        raise AppError(
            code="DRAFT_ALREADY_PROCESSED",
            message=f"Draft is already '{draft.status}'.",
            status_code=400,
        )

    if body.items is None and body.notes is None:
        raise AppError(
            code="NO_CHANGES_PROVIDED",
            message="Provide updated items or notes for the draft.",
            status_code=400,
        )

    before_state = {
        "items": draft.items,
        "total_estimated": str(draft.total_estimated),
        "notes": draft.notes,
    }

    if body.items is not None:
        customer = db.get(User, draft.customer_id)
        customer_role = customer.role.name if customer and customer.role else None
        price_list_name = resolve_price_list_name_for_role(customer_role)
        price_list = catalog_repo.get_price_list_by_name(db, price_list_name)
        if not price_list:
            raise AppError(
                code="PRICE_LIST_NOT_FOUND",
                message=f"Price list '{price_list_name}' not found.",
                status_code=404,
            )

        existing_reasons: dict[str, str] = {}
        if isinstance(draft.items, list):
            for existing_item in draft.items:
                if isinstance(existing_item, dict) and existing_item.get("reason"):
                    existing_reasons[str(existing_item.get("variant_id"))] = str(
                        existing_item["reason"]
                    )

        merged: dict[uuid.UUID, Decimal] = {}
        for item in body.items:
            merged[item.variant_id] = merged.get(item.variant_id, Decimal("0")) + item.quantity

        stock_map = get_available_stock_map(db, list(merged.keys()))
        updated_items: list[dict[str, str]] = []
        new_total = Decimal("0.00")
        for v_id, qty in merged.items():
            variant = db.scalar(
                select(ProductVariant)
                .options(joinedload(ProductVariant.product))
                .where(ProductVariant.id == v_id)
            )
            if not variant:
                raise AppError(
                    code="VARIANT_NOT_FOUND",
                    message=f"Variant '{v_id}' not found.",
                    status_code=404,
                )
            if not variant.is_active or not variant.product or not variant.product.is_active:
                raise AppError(
                    code="VARIANT_INACTIVE",
                    message=f"Variant '{variant.sku}' is inactive.",
                    status_code=400,
                )
            if qty > Decimal("10000"):
                raise AppError(
                    code="QUANTITY_TOO_LARGE",
                    message=f"Quantity for variant '{variant.sku}' cannot exceed 10,000.",
                    status_code=400,
                )
            unit_price = catalog_repo.get_latest_price_for_variant(db, price_list.id, variant.id)
            if unit_price is None:
                raise AppError(
                    code="PRICE_NOT_FOUND",
                    message=(
                        f"Variant '{variant.sku}' has no active price in price list "
                        f"'{price_list_name}'."
                    ),
                    status_code=404,
                )
            line_total = (qty * unit_price).quantize(Decimal("0.01"))
            new_total += line_total
            avail_str = str(stock_map.get(variant.id, Decimal("0")).quantize(Decimal("0.001")))
            updated_entry: dict[str, str] = {
                "variant_id": str(variant.id),
                "sku": variant.sku,
                "quantity": str(qty),
                "unit_price": f"{unit_price:.2f}",
                "line_total": f"{line_total:.2f}",
                "price_list_code": price_list_name,
                "available_stock": avail_str,
            }
            if str(variant.id) in existing_reasons:
                updated_entry["reason"] = existing_reasons[str(variant.id)]
            updated_items.append(updated_entry)
        draft.items = updated_items
        draft.total_estimated = new_total.quantize(Decimal("0.01"))

    if body.notes is not None:
        draft.notes = body.notes

    log_action(
        db,
        actor_id=current_user.id,
        action="UPDATE_ORDER_DRAFT",
        entity="order_drafts",
        entity_id=draft.id,
        before=before_state,
        after={
            "items": draft.items,
            "total_estimated": str(draft.total_estimated),
            "notes": draft.notes,
        },
    )
    db.commit()
    db.refresh(draft)
    return OrderDraftRead.model_validate(draft)


@router.post("/drafts/{draft_id}/reject", response_model=OrderDraftRead)
def reject_order_draft(
    draft_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    body: OrderDraftRejectRequest | None = None,
) -> OrderDraftRead:
    """Reject a pending AI order draft without creating an order (Rule 62)."""
    draft = db.scalar(select(OrderDraft).where(OrderDraft.id == draft_id).with_for_update())
    if not draft:
        raise AppError(code="DRAFT_NOT_FOUND", message="Order draft not found.", status_code=404)

    user_role = current_user.role.name if current_user.role else ""
    if user_role != "owner" and draft.customer_id != current_user.id:
        raise AppError(
            code="FORBIDDEN", message="You do not own this order draft.", status_code=403
        )

    if draft.status != "draft":
        raise AppError(
            code="DRAFT_ALREADY_PROCESSED",
            message=f"Draft is already '{draft.status}'.",
            status_code=400,
        )

    reason = body.reason.strip() if body and body.reason else None
    draft.status = "rejected"
    if reason:
        draft.notes = (
            f"{draft.notes} | Rejected: {reason}" if draft.notes else f"Rejected: {reason}"
        )

    log_action(
        db,
        actor_id=current_user.id,
        action="REJECT_ORDER_DRAFT",
        entity="order_drafts",
        entity_id=draft.id,
        before={"status": "draft"},
        after={"status": "rejected", "reason": reason},
    )
    db.commit()
    db.refresh(draft)
    return OrderDraftRead.model_validate(draft)


@router.post("/drafts/{draft_id}/approve", response_model=DraftApprovalResponse)
def approve_order_draft(
    draft_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> DraftApprovalResponse:
    """Human-in-the-loop: dealer or consumer approves AI order draft (Rule 62)."""
    draft = db.scalar(select(OrderDraft).where(OrderDraft.id == draft_id).with_for_update())
    if not draft:
        raise AppError(code="DRAFT_NOT_FOUND", message="Order draft not found.", status_code=404)

    user_role = current_user.role.name if current_user.role else ""
    if user_role != "owner" and draft.customer_id != current_user.id:
        raise AppError(
            code="FORBIDDEN", message="You do not own this order draft.", status_code=403
        )

    if draft.status != "draft":
        raise AppError(
            code="DRAFT_ALREADY_PROCESSED",
            message=f"Draft is already '{draft.status}'.",
            status_code=400,
        )

    if not draft.items:
        raise AppError(
            code="EMPTY_DRAFT",
            message="Cannot approve an order draft with no items.",
            status_code=400,
        )

    # Verify all referenced variants exist and remain active before placing an order
    for it in draft.items:
        v_id = (
            uuid.UUID(it["variant_id"]) if isinstance(it["variant_id"], str) else it["variant_id"]
        )
        variant = db.scalar(
            select(ProductVariant)
            .options(joinedload(ProductVariant.product))
            .where(ProductVariant.id == v_id)
        )
        if not variant:
            raise AppError(
                code="VARIANT_NOT_FOUND",
                message=f"Variant '{v_id}' not found.",
                status_code=404,
            )
        if not variant.is_active or not variant.product or not variant.product.is_active:
            raise AppError(
                code="VARIANT_INACTIVE",
                message=f"Variant '{variant.sku}' is inactive.",
                status_code=400,
            )

    from app.orders.service import reserve_order

    customer = db.get(User, draft.customer_id)
    customer_role = customer.role.name if customer and customer.role else None
    default_price_list_code = resolve_price_list_name_for_role(customer_role)

    # 1. Update draft status to approved
    draft.status = "approved"

    # 2. Create actual order in orders table (M5 Model)
    order_num = f"ORD-AI-{uuid.uuid4().hex[:8].upper()}"
    draft_total = Decimal(str(draft.total_estimated or "0.00")).quantize(Decimal("0.01"))
    order = Order(
        id=uuid.uuid4(),
        order_number=order_num,
        customer_id=draft.customer_id,
        order_type="sales",
        status="pending",
        idempotency_key=f"ai-draft-{draft.id}",
        total_amount=draft_total,
        currency="INR",
    )
    db.add(order)
    db.flush()

    # 3. Add order items with immutable price snapshot (Invariants B8, B12)
    accumulated_total = Decimal("0.00")
    for it in draft.items:
        v_id = (
            uuid.UUID(it["variant_id"]) if isinstance(it["variant_id"], str) else it["variant_id"]
        )
        qty = Decimal(str(it["quantity"]))
        unit_price = Decimal(str(it.get("unit_price", "0.00"))).quantize(Decimal("0.01"))
        line_total = Decimal(str(it.get("line_total", unit_price * qty))).quantize(Decimal("0.01"))
        price_list_code = str(it.get("price_list_code") or default_price_list_code)
        accumulated_total += line_total

        item = OrderItem(
            id=uuid.uuid4(),
            order_id=order.id,
            variant_id=v_id,
            quantity=qty,
            unit_price_snapshot=unit_price,
            price_list_code=price_list_code,
            line_total=line_total,
        )
        db.add(item)

    if draft_total == Decimal("0.00") and accumulated_total > Decimal("0.00"):
        order.total_amount = accumulated_total

    draft_id = draft.id

    log_action(
        db,
        actor_id=current_user.id,
        action="APPROVE_ORDER_DRAFT",
        entity="order_drafts",
        entity_id=draft.id,
        before={"status": "draft"},
        after={"status": "approved", "order_id": str(order.id), "order_number": order_num},
    )

    # Persist the order and its line items. The stock reservation below runs as a
    # separate, all-or-nothing transaction: a multi-line order either reserves
    # every line or none of them (Invariant B4).
    db.commit()

    # 4. Initiate FEFO stock reservation upon draft approval (Requirement R3).
    #    An order that cannot be reserved stays in 'pending' status and awaits
    #    fulfilment. The outcome is never silent: it is reported in the response
    #    and recorded in the audit log.
    reservation_status = "reserved"
    reservation_message = f"Stock reserved for order {order_num}."
    try:
        reserve_order(db=db, order_id=order.id, actor_id=current_user.id)
    except AppError as exc:
        reservation_status = "not_reserved"
        reservation_message = (
            f"Order {order_num} was created but stock could not be reserved: "
            f"{exc.message} The order stays in 'pending' status until stock is available."
        )
        log_action(
            db,
            actor_id=current_user.id,
            action="APPROVE_DRAFT_RESERVATION_FAILED",
            entity="order_drafts",
            entity_id=draft_id,
            before={"status": "draft"},
            after={
                "status": "approved",
                "reservation_status": reservation_status,
                "error_code": exc.code,
                "reason": exc.message,
            },
        )
        db.commit()

    db.refresh(order)

    return DraftApprovalResponse(
        draft_id=draft_id,
        status="approved",
        message=f"Order {order_num} has been successfully submitted and placed.",
        order_id=order.id,
        reservation_status=reservation_status,
        reservation_message=reservation_message,
    )


@router.get("/forecasts", response_model=list[ForecastEvaluationItem])
def get_forecast_evaluations(
    current_user: Annotated[User, Depends(require_ai_staff)],
    db: Annotated[Session, Depends(get_db)],
    variant_id: uuid.UUID | None = Query(None, description="Optional variant UUID filter"),
) -> list[ForecastEvaluationItem]:
    """Staff/Owner: Retrieve latest forecast evaluations comparing models to baselines (Rule 66)."""
    if variant_id is not None:
        variant = db.get(ProductVariant, variant_id)
        if not variant:
            raise AppError(
                code="VARIANT_NOT_FOUND",
                message=f"Variant '{variant_id}' not found.",
                status_code=404,
            )
        evals = db.scalars(
            select(ForecastEvaluation)
            .where(ForecastEvaluation.variant_id == variant_id)
            .order_by(desc(ForecastEvaluation.created_at))
            .limit(20)
        ).all()
        if not evals:
            records = generate_synthetic_history(variant_sku=variant.sku, base_demand=500.0)
            pipeline = ForecastingPipeline(records)
            pipeline.run_evaluations(db=db, variant_id=variant.id)
            evals = db.scalars(
                select(ForecastEvaluation)
                .where(ForecastEvaluation.variant_id == variant_id)
                .order_by(desc(ForecastEvaluation.created_at))
                .limit(20)
            ).all()
    else:
        evals = db.scalars(
            select(ForecastEvaluation).order_by(desc(ForecastEvaluation.created_at)).limit(20)
        ).all()

        # If empty, run the pipeline on the fly to generate baseline benchmarks
        if not evals:
            records = generate_synthetic_history(variant_sku="GM-250G", base_demand=500.0)
            pipeline = ForecastingPipeline(records)
            pipeline.run_evaluations(db=db)
            evals = db.scalars(
                select(ForecastEvaluation).order_by(desc(ForecastEvaluation.created_at)).limit(20)
            ).all()

    # Populate WAPE fallback on legacy rows evaluated prior to migration 0011
    fallback_wape: dict[str, Decimal | None] = {}
    if any(e.wape is None for e in evals):
        ref_sku = "GM-250G"
        if variant_id is not None:
            ref_var = db.get(ProductVariant, variant_id)
            if ref_var:
                ref_sku = ref_var.sku
        ref_eval = ForecastingPipeline(
            generate_synthetic_history(variant_sku=ref_sku, base_demand=500.0)
        ).run_evaluations()
        for m_name, m_data in ref_eval["models"].items():
            fallback_wape[m_name] = m_data["metrics"].get("wape")

    return [
        ForecastEvaluationItem(
            id=e.id,
            model=e.model,
            mae=e.mae,
            rmse=e.rmse,
            mape=e.mape,
            wape=e.wape if e.wape is not None else fallback_wape.get(e.model),
            mase=e.mase,
            test_period=e.test_period,
            notes=e.notes,
        )
        for e in evals
    ]


@router.get("/forecasts/series", response_model=VariantForecastSeriesResponse)
def get_forecast_series(
    current_user: Annotated[User, Depends(require_ai_staff)],
    db: Annotated[Session, Depends(get_db)],
    variant_id: uuid.UUID | None = Query(None, description="Optional variant UUID"),
) -> VariantForecastSeriesResponse:
    """Staff/Owner: Retrieve historical and predicted demand series for a variant."""
    if variant_id is not None:
        variant = db.scalar(
            select(ProductVariant)
            .options(joinedload(ProductVariant.product))
            .where(ProductVariant.id == variant_id)
        )
        if not variant:
            raise AppError(
                code="VARIANT_NOT_FOUND",
                message=f"Variant '{variant_id}' not found.",
                status_code=404,
            )
    else:
        variant = db.scalar(
            select(ProductVariant)
            .join(Product, Product.id == ProductVariant.product_id)
            .options(joinedload(ProductVariant.product))
            .where(ProductVariant.is_active.is_(True), Product.is_active.is_(True))
            .order_by(ProductVariant.sku.asc())
            .limit(1)
        )
        if not variant:
            raise AppError(
                code="VARIANT_NOT_FOUND",
                message="No active product variants available for forecasting.",
                status_code=404,
            )

    records = generate_synthetic_history(variant_sku=variant.sku, base_demand=500.0)
    pipeline = ForecastingPipeline(records)
    has_stored = (
        db.scalar(select(SalesForecast.id).where(SalesForecast.variant_id == variant.id).limit(1))
        is not None
    )
    eval_res = pipeline.run_evaluations(db=None if has_stored else db, variant_id=variant.id)

    preds_by_period: dict[str, dict[str, Decimal]] = {}
    for model_name, data in eval_res["models"].items():
        for p_period, p_val in zip(eval_res["periods"], data["predictions"], strict=True):
            preds_by_period.setdefault(p_period, {})[model_name] = Decimal(str(p_val))

    stored_rows = db.scalars(
        select(SalesForecast)
        .where(SalesForecast.variant_id == variant.id)
        .order_by(SalesForecast.created_at.asc())
    ).all()
    for row in stored_rows:
        preds_by_period.setdefault(row.period, {})[row.model] = Decimal(str(row.predicted_quantity))

    series = [
        ForecastPointItem(
            period=rec.period,
            actual_quantity=rec.actual_quantity,
            is_train=rec.is_train,
            predictions=preds_by_period.get(rec.period, {}),
        )
        for rec in records
    ]

    return VariantForecastSeriesResponse(
        variant_id=variant.id,
        sku=variant.sku,
        product_name=variant.product.name if variant.product else "Spice",
        is_synthetic=True,
        data_source_note=(
            "Synthetic 24-month demand series (seed=42); not live sponsor sales data."
        ),
        recommended_model="seasonal_naive",
        series=series,
    )


@router.get("/recommendations/reorder", response_model=list[ReorderRecommendationItem])
def get_reorder_recommendations(
    current_user: Annotated[User, Depends(require_ai_staff)],
    db: Annotated[Session, Depends(get_db)],
) -> list[ReorderRecommendationItem]:
    """Staff/Owner: Retrieve explainable reorder recommendations (Rule 129, B1, B2)."""
    today = date.today()
    horizon_30d = today + timedelta(days=30)
    variants = db.scalars(
        select(ProductVariant)
        .join(Product, Product.id == ProductVariant.product_id)
        .options(joinedload(ProductVariant.product))
        .where(ProductVariant.is_active.is_(True), Product.is_active.is_(True))
        .order_by(ProductVariant.sku.asc())
    ).all()
    recommendations = []

    for v in variants:
        avail = db.scalar(
            select(
                func.coalesce(
                    func.sum(InventoryBalance.on_hand - InventoryBalance.reserved), Decimal("0")
                )
            )
            .join(ProductionBatch, ProductionBatch.id == InventoryBalance.batch_id)
            .join(Warehouse, Warehouse.id == InventoryBalance.warehouse_id)
            .where(
                ProductionBatch.variant_id == v.id,
                ProductionBatch.status == "released",
                ProductionBatch.expiry_date >= today,
                Warehouse.is_active.is_(True),
            )
        ) or Decimal("0")

        earliest_expiry = db.scalar(
            select(func.min(ProductionBatch.expiry_date))
            .join(InventoryBalance, InventoryBalance.batch_id == ProductionBatch.id)
            .join(Warehouse, Warehouse.id == InventoryBalance.warehouse_id)
            .where(
                ProductionBatch.variant_id == v.id,
                ProductionBatch.status == "released",
                ProductionBatch.expiry_date >= today,
                Warehouse.is_active.is_(True),
                (InventoryBalance.on_hand - InventoryBalance.reserved) > Decimal("0"),
            )
        )

        expiring_30d = db.scalar(
            select(
                func.coalesce(
                    func.sum(InventoryBalance.on_hand - InventoryBalance.reserved), Decimal("0")
                )
            )
            .join(ProductionBatch, ProductionBatch.id == InventoryBalance.batch_id)
            .join(Warehouse, Warehouse.id == InventoryBalance.warehouse_id)
            .where(
                ProductionBatch.variant_id == v.id,
                ProductionBatch.status == "released",
                ProductionBatch.expiry_date >= today,
                ProductionBatch.expiry_date <= horizon_30d,
                Warehouse.is_active.is_(True),
                (InventoryBalance.on_hand - InventoryBalance.reserved) > Decimal("0"),
            )
        ) or Decimal("0")

        monthly_forecast, forecast_source = _resolve_monthly_forecast(db, v)
        rec = compute_reorder_recommendation(
            variant_id=str(v.id),
            sku=v.sku,
            product_name=v.product.name if v.product else "Spice",
            available_stock=avail,
            monthly_forecast=monthly_forecast,
            lead_time_days=14,
            safety_days=7,
        )
        explained = explain_reorder_decision(
            product_name=rec.product_name,
            sku=rec.sku,
            available_stock=rec.available_stock,
            monthly_forecast=rec.monthly_forecast,
            daily_demand=rec.daily_demand,
            lead_time_days=rec.lead_time_days,
            safety_stock=rec.safety_stock,
            reorder_point=rec.reorder_point,
            reorder_needed=rec.reorder_needed,
            recommended_order_quantity=rec.recommended_order_quantity,
            forecast_source=forecast_source,
            earliest_expiry_date=earliest_expiry,
            expiring_stock_30d=float(expiring_30d),
        )
        recommendations.append(
            ReorderRecommendationItem(
                variant_id=rec.variant_id,
                sku=rec.sku,
                product_name=rec.product_name,
                available_stock=rec.available_stock,
                monthly_forecast=rec.monthly_forecast,
                predicted_monthly_demand=explained["predicted_monthly_demand"],
                expected_shortfall=explained["expected_shortfall"],
                recommended_action=explained["recommended_action"],
                daily_demand=rec.daily_demand,
                lead_time_days=rec.lead_time_days,
                safety_stock=rec.safety_stock,
                reorder_point=rec.reorder_point,
                reorder_needed=rec.reorder_needed,
                recommended_order_quantity=rec.recommended_order_quantity,
                forecast_source=forecast_source,
                earliest_expiry_date=earliest_expiry,
                expiring_stock_30d=round(float(expiring_30d), 1),
                supplier_name=None,
                explanation=explained["explanation"],
            )
        )

    return recommendations


@router.get("/recommendations/expiry-risk", response_model=BatchExpiryRiskResponse)
def get_batch_expiry_risks(
    current_user: Annotated[User, Depends(require_ai_staff)],
    db: Annotated[Session, Depends(get_db)],
    warehouse_id: uuid.UUID | None = Query(None, description="Optional active warehouse filter"),
) -> BatchExpiryRiskResponse:
    """Staff/Owner: Evaluate batch expiry risk against projected variant demand (T-072)."""
    avail_expr = InventoryBalance.on_hand - InventoryBalance.reserved
    stmt = (
        select(
            ProductionBatch.batch_code,
            ProductionBatch.variant_id,
            ProductionBatch.expiry_date,
            ProductVariant,
            Product.name.label("product_name"),
            Warehouse.id.label("warehouse_id"),
            Warehouse.name.label("warehouse_name"),
            avail_expr.label("available_stock"),
        )
        .join(ProductionBatch, ProductionBatch.id == InventoryBalance.batch_id)
        .join(Warehouse, Warehouse.id == InventoryBalance.warehouse_id)
        .join(ProductVariant, ProductVariant.id == ProductionBatch.variant_id)
        .join(Product, Product.id == ProductVariant.product_id)
        .where(
            ProductionBatch.status == "released",
            Warehouse.is_active.is_(True),
            avail_expr > Decimal("0"),
        )
        .order_by(ProductionBatch.expiry_date.asc(), ProductionBatch.batch_code.asc())
    )
    if warehouse_id is not None:
        stmt = stmt.where(InventoryBalance.warehouse_id == warehouse_id)

    rows = db.execute(stmt).all()
    forecast_cache: dict[uuid.UUID, tuple[float, str]] = {}
    items: list[BatchExpiryRiskItem] = []

    for row in rows:
        variant = row.ProductVariant
        if variant.id not in forecast_cache:
            forecast_cache[variant.id] = _resolve_monthly_forecast(db, variant)
        monthly_forecast, forecast_source = forecast_cache[variant.id]

        risk = compute_batch_expiry_risk(
            batch_code=row.batch_code,
            expiry_date=row.expiry_date,
            available_stock=row.available_stock,
            monthly_forecast=monthly_forecast,
        )
        items.append(
            BatchExpiryRiskItem(
                batch_code=risk["batch_code"],
                variant_id=row.variant_id,
                sku=variant.sku,
                product_name=row.product_name,
                warehouse_id=row.warehouse_id,
                warehouse_name=row.warehouse_name,
                expiry_date=row.expiry_date,
                days_until_expiry=risk["days_until_expiry"],
                available_stock=risk["available_stock"],
                monthly_forecast=round(monthly_forecast, 1),
                forecast_source=forecast_source,
                projected_consumption_until_expiry=risk["projected_consumption_until_expiry"],
                estimated_unsold_quantity=risk["estimated_unsold_quantity"],
                risk_level=risk["risk_level"],
                suggested_action=risk["suggested_action"],
            )
        )

    return BatchExpiryRiskResponse(total=len(items), items=items)


@router.get("/tool-runs", response_model=list[ToolRunLogItem])
def get_tool_runs(
    current_user: Annotated[User, Depends(require_ai_owner)],
    db: Annotated[Session, Depends(get_db)],
    limit: int = Query(default=50, ge=1, le=200),
) -> list[ToolRunLogItem]:
    """Owner only: Audit log of all AI tool executions (Rule 65)."""
    logs = db.scalars(select(AIToolRun).order_by(desc(AIToolRun.created_at)).limit(limit)).all()
    return [
        ToolRunLogItem(
            id=log.id,
            user_id=log.user_id,
            tool=log.tool,
            args=log.args,
            result=log.result,
            status=log.status,
            error_message=log.error_message,
            created_at=str(log.created_at),
        )
        for log in logs
    ]
