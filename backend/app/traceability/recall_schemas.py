"""Pydantic schemas for Bi-directional Traceability & AI Product Recall Intelligence (Phase 5)."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class TraceabilityLineageResponse(BaseModel):
    """Full supply-chain lineage graph across Supplier, Raw Material, Batch, QC, and Partners."""

    target_type: Literal["material_lot", "production_batch", "supplier", "order"]
    target_id: uuid.UUID
    suppliers: list[dict[str, Any]] = Field(default_factory=list)
    raw_materials: list[dict[str, Any]] = Field(default_factory=list)
    material_lots: list[dict[str, Any]] = Field(default_factory=list)
    batch_material_links: list[dict[str, Any]] = Field(default_factory=list)
    production_batches: list[dict[str, Any]] = Field(default_factory=list)
    quality_records: list[dict[str, Any]] = Field(default_factory=list)
    warehouse_balances: list[dict[str, Any]] = Field(default_factory=list)
    orders: list[dict[str, Any]] = Field(default_factory=list)
    distributors: list[dict[str, Any]] = Field(default_factory=list)
    dealers: list[dict[str, Any]] = Field(default_factory=list)
    consumers: list[dict[str, Any]] = Field(default_factory=list)
    impact_summary: dict[str, Any] = Field(default_factory=dict)


class RecallInvestigationCreate(BaseModel):
    """Request payload to draft a recall investigation (starts strictly in 'draft' status)."""

    trigger_type: Literal["material_lot", "production_batch", "supplier"]
    trigger_id: uuid.UUID
    title: str | None = Field(None, min_length=3, max_length=200)
    reason: str = Field(..., min_length=5, max_length=2000)
    severity: Literal["low", "medium", "high", "critical"] = "high"


class RecallNotificationDraftUpdate(BaseModel):
    """Optional edits to a recall notification draft before human approval."""

    recipient_id: str = Field(..., min_length=1, max_length=80)
    subject: str | None = Field(None, min_length=3, max_length=200)
    message_body: str | None = Field(None, min_length=5, max_length=4000)


class RecallApproveRequest(BaseModel):
    """Human approval of recall notification drafts and optional quarantine hold on batches."""

    approve_notifications: bool = True
    selected_recipient_ids: list[str] | None = Field(
        None, description="Approve only specific recipient_ids; omit to approve all drafts."
    )
    hold_affected_batches: bool = Field(
        False,
        description=(
            "When true, transitions any affected 'released' batches to 'on_hold' via "
            "the canonical batch state machine (blocks FEFO reservations)."
        ),
    )
    approval_notes: str | None = Field(None, max_length=1000)
    edited_drafts: list[RecallNotificationDraftUpdate] | None = None


class RecallRejectRequest(BaseModel):
    """Reject / cancel a recall draft without sending notifications or altering batch status."""

    reason: str | None = Field(None, max_length=1000)


class RecallInvestigationRead(BaseModel):
    """Read schema for a recall investigation record."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    recall_code: str
    title: str
    trigger_type: str
    trigger_id: str
    reason: str
    severity: str
    status: str
    trace_graph: dict[str, Any] = Field(default_factory=dict)
    impact_summary: dict[str, Any] = Field(default_factory=dict)
    ai_report: str
    notification_drafts: list[dict[str, Any]] = Field(default_factory=list)
    created_by: uuid.UUID
    approved_by: uuid.UUID | None = None
    approved_at: datetime | None = None
    approval_notes: str | None = None
    created_at: datetime
    updated_at: datetime


class RecallApprovalOutcome(BaseModel):
    """Result returned after owner human approval of a recall draft."""

    recall: RecallInvestigationRead
    approved_notification_count: int
    held_batch_codes: list[str] = Field(default_factory=list)
