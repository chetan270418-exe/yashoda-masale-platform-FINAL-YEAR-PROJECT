"""Pydantic schemas for AI endpoints."""

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class ChatRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=500)


class SourceCitation(BaseModel):
    document: str
    section: str
    excerpt: str


class ChatResponse(BaseModel):
    answer: str
    sources: list[SourceCitation] = Field(default_factory=list)
    # The subset of `sources` the answer actually cited, and the number of
    # citation labels the model invented. A non-zero count means part of the
    # answer was not grounded in the approved context.
    cited_sources: list[SourceCitation] = Field(default_factory=list)
    invalid_citations: int = 0


class AgentQueryRequest(BaseModel):
    prompt: str = Field(..., min_length=2, max_length=500)


class AgentQueryResponse(BaseModel):
    message: str
    tool_used: str | None = None
    result: dict[str, Any] | None = None


class DraftApprovalResponse(BaseModel):
    draft_id: uuid.UUID
    status: str
    message: str
    order_id: uuid.UUID | None = None
    # Reservation outcome for the approved order. "reserved" means stock was
    # allocated by FEFO; "not_reserved" means the order was created but could not
    # be fulfilled from current stock and stays in 'pending' status. The outcome is
    # never silent: it is reported here and written to the audit log.
    reservation_status: str = "reserved"
    reservation_message: str | None = None


class ForecastEvaluationItem(BaseModel):
    id: uuid.UUID
    model: str
    mae: Decimal
    rmse: Decimal
    mape: Decimal | None
    wape: Decimal | None = None
    test_period: str
    notes: str | None
    # Scale-free skill score against the seasonal naive baseline. Below 1 means
    # the model beat the baseline.
    mase: Decimal | None = None


class ReorderRecommendationItem(BaseModel):
    variant_id: str
    sku: str
    product_name: str
    available_stock: float
    monthly_forecast: float
    predicted_monthly_demand: float
    expected_shortfall: float
    recommended_action: str
    daily_demand: float
    lead_time_days: int
    safety_stock: float
    reorder_point: float
    reorder_needed: bool
    recommended_order_quantity: float
    forecast_source: str = "seasonal_naive"
    earliest_expiry_date: date | None = None
    expiring_stock_30d: float = 0.0
    supplier_name: str | None = None
    explanation: str = ""


class BatchExpiryRiskItem(BaseModel):
    batch_code: str
    variant_id: uuid.UUID
    sku: str
    product_name: str
    warehouse_id: uuid.UUID
    warehouse_name: str
    expiry_date: date
    days_until_expiry: int
    available_stock: float
    monthly_forecast: float
    forecast_source: str
    projected_consumption_until_expiry: float
    estimated_unsold_quantity: float
    risk_level: str
    suggested_action: str


class BatchExpiryRiskResponse(BaseModel):
    total: int
    items: list[BatchExpiryRiskItem] = Field(default_factory=list)


class ForecastPointItem(BaseModel):
    model_config = ConfigDict(ser_json_decimal="string")

    period: str
    actual_quantity: Decimal | None = None
    is_train: bool | None = None
    predictions: dict[str, Decimal] = Field(default_factory=dict)


class VariantForecastSeriesResponse(BaseModel):
    model_config = ConfigDict(ser_json_decimal="string")

    variant_id: uuid.UUID
    sku: str
    product_name: str
    is_synthetic: bool = True
    data_source_note: str
    recommended_model: str = "seasonal_naive"
    series: list[ForecastPointItem] = Field(default_factory=list)


class OrderDraftItemInput(BaseModel):
    variant_id: uuid.UUID
    quantity: Decimal = Field(..., gt=Decimal("0"), le=Decimal("10000"), decimal_places=3)


class OrderDraftUpdateRequest(BaseModel):
    items: list[OrderDraftItemInput] | None = Field(None, min_length=1, max_length=50)
    notes: str | None = Field(None, max_length=1000)


class OrderDraftRejectRequest(BaseModel):
    reason: str | None = Field(None, max_length=500)


class OrderDraftRead(BaseModel):
    model_config = ConfigDict(from_attributes=True, ser_json_decimal="string")

    id: uuid.UUID
    customer_id: uuid.UUID
    items: list[dict[str, Any]] = Field(default_factory=list)
    total_estimated: Decimal
    status: str
    created_by_ai: bool
    notes: str | None = None
    created_at: datetime
    updated_at: datetime


class ToolRunLogItem(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID | None
    tool: str
    args: dict[str, Any]
    result: dict[str, Any] | None
    status: str
    error_message: str | None
    created_at: str
