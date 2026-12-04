"""HTTP Endpoints for Bi-directional Traceability & AI Product Recall Intelligence (Phase 5)."""

from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.auth.dependencies import require_roles
from app.auth.models import User
from app.core.db import get_db
from app.core.rate_limit import RateLimiter
from app.traceability import recall_service
from app.traceability.recall_schemas import (
    RecallApprovalOutcome,
    RecallApproveRequest,
    RecallInvestigationCreate,
    RecallInvestigationRead,
    RecallRejectRequest,
    TraceabilityLineageResponse,
)

router = APIRouter(prefix="/api/v1/recalls", tags=["recalls"])

require_lineage_reader = require_roles("owner", "factory", "warehouse")
require_recall_drafter = require_roles("owner", "factory")
require_recall_approver = require_roles("owner")

recall_ai_rate_limiter = RateLimiter(max_requests=20, window_seconds=60, name="ai_recall")


@router.get(
    "/lineage/batch/{batch_id}",
    response_model=TraceabilityLineageResponse,
    summary="Bi-directional traceability graph centered on a production batch",
)
def get_batch_lineage(
    batch_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    _current_user: Annotated[User, Depends(require_lineage_reader)],
) -> TraceabilityLineageResponse:
    """Trace upstream (Supplier -> Raw Material -> Lot) and downstream (QC -> Partners)."""
    data = recall_service.build_traceability_lineage(
        db, target_type="production_batch", target_id=batch_id
    )
    return TraceabilityLineageResponse(**data)


@router.get(
    "/lineage/material-lot/{lot_id}",
    response_model=TraceabilityLineageResponse,
    summary="Forward traceability graph from a raw material lot",
)
def get_material_lot_lineage(
    lot_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    _current_user: Annotated[User, Depends(require_lineage_reader)],
) -> TraceabilityLineageResponse:
    """Trace forward from a raw material lot to batches, warehouses, and partners."""
    data = recall_service.build_traceability_lineage(
        db, target_type="material_lot", target_id=lot_id
    )
    return TraceabilityLineageResponse(**data)


@router.get(
    "/lineage/order/{order_id}",
    response_model=TraceabilityLineageResponse,
    summary="Backward traceability graph from a customer or dealer order",
)
def get_order_lineage(
    order_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    _current_user: Annotated[User, Depends(require_lineage_reader)],
) -> TraceabilityLineageResponse:
    """Trace backward from an order to batches, QC records, raw material lots, and suppliers."""
    data = recall_service.build_traceability_lineage(db, target_type="order", target_id=order_id)
    return TraceabilityLineageResponse(**data)


@router.post(
    "",
    response_model=RecallInvestigationRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(recall_ai_rate_limiter)],
    summary="Create a DRAFT AI recall investigation and notification drafts",
)
def create_recall(
    payload: RecallInvestigationCreate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(require_recall_drafter)],
) -> RecallInvestigationRead:
    """Build trace impact report and notification drafts (strictly DRAFT until Owner approves)."""
    row = recall_service.create_recall_investigation(
        db,
        trigger_type=payload.trigger_type,
        trigger_id=payload.trigger_id,
        title=payload.title,
        reason=payload.reason,
        severity=payload.severity,
        actor_id=current_user.id,
    )
    return RecallInvestigationRead.model_validate(row)


@router.get(
    "",
    response_model=list[RecallInvestigationRead],
    summary="List recall investigations",
)
def list_recalls(
    db: Annotated[Session, Depends(get_db)],
    _current_user: Annotated[User, Depends(require_recall_drafter)],
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
) -> list[RecallInvestigationRead]:
    """List recall investigations newest first (Owner and Factory)."""
    rows = recall_service.list_recall_investigations(db, limit=limit, offset=offset)
    return [RecallInvestigationRead.model_validate(r) for r in rows]


@router.get(
    "/{recall_id}",
    response_model=RecallInvestigationRead,
    summary="Get one recall investigation",
)
def get_recall(
    recall_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    _current_user: Annotated[User, Depends(require_recall_drafter)],
) -> RecallInvestigationRead:
    """Retrieve recall investigation with full trace graph and notification drafts."""
    row = recall_service.get_recall_investigation(db, recall_id)
    return RecallInvestigationRead.model_validate(row)


@router.post(
    "/{recall_id}/approve",
    response_model=RecallApprovalOutcome,
    summary="Owner approves recall notification drafts and optional batch holds",
)
def approve_recall(
    recall_id: uuid.UUID,
    payload: RecallApproveRequest,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(require_recall_approver)],
) -> RecallApprovalOutcome:
    """Human-in-the-loop Owner sign-off on recall notifications and batch holds."""
    outcome = recall_service.approve_recall_investigation(
        db,
        recall_id=recall_id,
        actor_id=current_user.id,
        approve_notifications=payload.approve_notifications,
        selected_recipient_ids=payload.selected_recipient_ids,
        hold_affected_batches=payload.hold_affected_batches,
        approval_notes=payload.approval_notes,
        edited_drafts=(
            [d.model_dump() for d in payload.edited_drafts] if payload.edited_drafts else None
        ),
    )
    return RecallApprovalOutcome(
        recall=RecallInvestigationRead.model_validate(outcome["recall"]),
        approved_notification_count=outcome["approved_notification_count"],
        held_batch_codes=outcome["held_batch_codes"],
    )


@router.post(
    "/{recall_id}/reject",
    response_model=RecallInvestigationRead,
    summary="Owner cancels/rejects a draft recall investigation",
)
def reject_recall(
    recall_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(require_recall_approver)],
    payload: RecallRejectRequest | None = None,
) -> RecallInvestigationRead:
    """Reject a draft recall investigation without modifying batch status."""
    row = recall_service.reject_recall_investigation(
        db,
        recall_id=recall_id,
        actor_id=current_user.id,
        reason=payload.reason if payload else None,
    )
    return RecallInvestigationRead.model_validate(row)
