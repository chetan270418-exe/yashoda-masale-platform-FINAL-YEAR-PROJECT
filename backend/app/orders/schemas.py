"""Pydantic schemas for Orders module (Milestone M1 / T-050).

Adheres to:
- Invariant B8: Price snapshot immutability
- Invariant B9: Role-based pricing
- Invariant B12: Strict Decimal money types serialized as strings
- Rule 48: Idempotency key uniqueness and replay
"""

import re
import uuid
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _normalize_indian_phone(raw: str) -> str:
    digits = re.sub(r"\D+", "", (raw or "").strip())
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if not re.fullmatch(r"[6-9]\d{9}", digits):
        raise ValueError("Phone must be a valid 10-digit Indian mobile number.")
    return digits


def _normalize_indian_pin(raw: str) -> str:
    cleaned = re.sub(r"\s+", "", (raw or "").strip())
    if not re.fullmatch(r"[1-9]\d{5}", cleaned):
        raise ValueError("Postal code must be a valid 6-digit Indian PIN code.")
    return cleaned


class ShippingAddressInput(BaseModel):
    """Validated Indian delivery address for order checkout."""

    recipient_name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(
        ...,
        min_length=10,
        max_length=20,
        description="10-digit Indian mobile number (optionally prefixed with +91).",
    )
    address_line1: str = Field(..., min_length=4, max_length=200)
    address_line2: str | None = Field(None, max_length=200)
    city: str = Field(..., min_length=2, max_length=100)
    state: str = Field(..., min_length=2, max_length=100)
    postal_code: str = Field(
        ...,
        min_length=6,
        max_length=12,
        description="6-digit Indian PIN code.",
    )

    @field_validator("recipient_name", "address_line1", "city", "state")
    @classmethod
    def _strip_required_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned

    @field_validator("address_line2")
    @classmethod
    def _strip_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @field_validator("phone")
    @classmethod
    def _validate_phone(cls, value: str) -> str:
        return _normalize_indian_phone(value)

    @field_validator("postal_code")
    @classmethod
    def _validate_postal_code(cls, value: str) -> str:
        return _normalize_indian_pin(value)


class UserAddressRead(BaseModel):
    """Read schema for a user's saved default delivery address."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    recipient_name: str
    phone: str
    address_line1: str
    address_line2: str | None = None
    city: str
    state: str
    postal_code: str
    is_default: bool = True
    created_at: datetime
    updated_at: datetime


class OrderItemCreate(BaseModel):
    """Schema for creating a line item within an order."""

    variant_id: uuid.UUID = Field(
        ...,
        description="Product variant UUID to order",
    )
    quantity: Decimal = Field(
        ...,
        gt=Decimal("0"),
        le=Decimal("10000"),
        decimal_places=3,
        description="Quantity ordered. Must be positive and <= 10,000 (up to 3 decimal places).",
    )

    model_config = ConfigDict(
        ser_json_decimal="string",
        json_schema_extra={
            "example": {
                "variant_id": "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
                "quantity": "5.000",
            }
        },
    )


class OrderCreate(BaseModel):
    """Schema for submitting a new order creation request (Rule 48)."""

    items: list[OrderItemCreate] = Field(
        ...,
        min_length=1,
        max_length=50,
        description="List of order lines. Must contain between 1 and 50 items.",
    )
    idempotency_key: str | None = Field(
        None,
        max_length=128,
        description="Optional client idempotency key (or via 'Idempotency-Key' header).",
    )
    order_type: str = Field(
        "sales",
        max_length=30,
        description="Order classification (e.g. sales, wholesale, sample).",
    )
    warehouse_id: uuid.UUID | None = Field(
        None,
        description="Optional preferred warehouse UUID for stock reservation.",
    )
    shipping_address: ShippingAddressInput | None = Field(
        None,
        description="Optional delivery address captured at checkout.",
    )
    save_address: bool = Field(
        True,
        description="Remember shipping_address as the user's default address when provided.",
    )
    payment_option: Literal["razorpay_online", "pay_on_delivery"] | None = Field(
        None,
        description="Selected checkout payment option ('razorpay_online' or 'pay_on_delivery').",
    )

    @field_validator("items")
    @classmethod
    def validate_unique_variants(cls, items: list[OrderItemCreate]) -> list[OrderItemCreate]:
        """Reject duplicate variant lines in the same order request to avoid ambiguity."""
        variant_ids = [item.variant_id for item in items]
        if len(variant_ids) != len(set(variant_ids)):
            raise ValueError(
                "Duplicate variant_id in order items. Combine quantities into a single item."
            )
        return items

    model_config = ConfigDict(
        ser_json_decimal="string",
        json_schema_extra={
            "example": {
                "idempotency_key": "order-req-20261029-001",
                "order_type": "standard",
                "items": [
                    {
                        "variant_id": "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
                        "quantity": "2.000",
                    }
                ],
            }
        },
    )


class OrderItemRead(BaseModel):
    """Read schema for an order line item with immutable price snapshot (B8, B12)."""

    model_config = ConfigDict(
        from_attributes=True,
        ser_json_decimal="string",
    )

    id: uuid.UUID = Field(..., description="Unique order item line UUID")
    order_id: uuid.UUID = Field(..., description="Parent order UUID")
    variant_id: uuid.UUID = Field(..., description="Product variant UUID")
    quantity: Decimal = Field(..., description="Quantity ordered (Numeric 14, 3)")
    unit_price_snapshot: Decimal = Field(
        ...,
        description="Immutable price snapshot resolved at order creation time (Numeric 12, 2)",
    )
    price_list_code: str = Field(
        ...,
        description="Source price list code used for snapshot ('MRP', 'DEALER', 'DISTRIBUTOR')",
    )
    line_total: Decimal = Field(
        ...,
        description="Calculated line total: unit_price_snapshot * quantity (Numeric 12, 2)",
    )
    created_at: datetime | None = Field(None, description="Line creation timestamp")


class OrderRead(BaseModel):
    """Read schema for a customer order."""

    model_config = ConfigDict(
        from_attributes=True,
        ser_json_decimal="string",
    )

    id: uuid.UUID = Field(..., description="Unique order UUID")
    order_number: str = Field(..., description="Human-readable unique order code, e.g. ORD-XXXX")
    customer_id: uuid.UUID | None = Field(None, description="Owner customer User UUID")
    order_type: str = Field("sales", description="Order type classification")
    status: str = Field(..., description="Order lifecycle status")
    total_amount: Decimal = Field(
        ...,
        description="Total order value in INR (sum of line_total values, Numeric 12, 2)",
    )
    currency: str = Field("INR", description="ISO currency code")
    idempotency_key: str | None = Field(None, description="Idempotency key for request replay")
    recipient_name: str | None = Field(None, description="Delivery recipient name")
    shipping_phone: str | None = Field(None, description="Delivery contact phone")
    shipping_address_line1: str | None = Field(None, description="Delivery street address line 1")
    shipping_address_line2: str | None = Field(None, description="Delivery street address line 2")
    shipping_city: str | None = Field(None, description="Delivery city")
    shipping_state: str | None = Field(None, description="Delivery state")
    shipping_postal_code: str | None = Field(None, description="Delivery 6-digit PIN code")
    payment_method_preference: str | None = Field(
        None, description="Preferred payment flow ('razorpay_online' or 'pay_on_delivery')"
    )
    created_at: datetime = Field(..., description="UTC creation timestamp")
    updated_at: datetime = Field(..., description="UTC last updated timestamp")
    items: list[OrderItemRead] = Field(
        default_factory=list, description="Snapshotted order line items"
    )


class OrderReserveRequest(BaseModel):
    """Payload for reserving order stock via FEFO (Invariants B1-B4)."""

    warehouse_id: uuid.UUID | None = Field(
        None,
        description=(
            "Target warehouse UUID for stock reservation. "
            "Defaults to primary active warehouse if omitted."
        ),
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "warehouse_id": "b1eebc99-9c0b-4ef8-bb6d-6bb9bd380b22",
            }
        },
    )


class OrderDispatchRequest(BaseModel):
    """Payload for dispatching a packed order (Invariant B5)."""

    carrier: str | None = Field(
        None,
        max_length=100,
        description="Logistics carrier name (e.g., 'BlueDart', 'Delhivery').",
    )
    tracking_ref: str | None = Field(
        None,
        max_length=128,
        description="Carrier tracking reference or consignment number.",
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "carrier": "BlueDart",
                "tracking_ref": "BD-98234710-IN",
            }
        },
    )


class OrderCancelRequest(BaseModel):
    """Payload for cancelling an order (Invariant B6)."""

    reason: str | None = Field(
        None,
        max_length=255,
        description="Optional reason for order cancellation.",
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "reason": "Customer requested cancellation before warehouse packaging.",
            }
        },
    )


class OrderReturnRequest(BaseModel):
    """Payload for recording a returned order for quarantine inspection (Invariant B7)."""

    reason: str = Field(
        ...,
        min_length=1,
        max_length=255,
        description="Mandatory reason for return and quality quarantine inspection (Invariant B7).",
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "reason": (
                    "Damaged outer packaging upon delivery; quarantined for quality inspection."
                ),
            }
        },
    )


class OrderReturnDecisionRequest(BaseModel):
    """Payload for warehouse/quality inspection decision on a returned order (Invariant B7)."""

    decision: Literal["restock", "quarantine", "scrap"] = Field(
        ...,
        description="Inspection outcome: only 'restock' restores sellable inventory.",
    )
    warehouse_id: uuid.UUID = Field(..., description="Target warehouse UUID")
    batch_id: uuid.UUID = Field(..., description="Target production batch UUID")
    quantity: Decimal = Field(
        ...,
        gt=Decimal("0"),
        le=Decimal("10000"),
        decimal_places=3,
        description="Inspected return quantity",
    )
    notes: str | None = Field(None, max_length=500, description="Inspection remarks")


class OrderReturnDecisionResponse(BaseModel):
    """Outcome of a warehouse/quality return inspection decision."""

    model_config = ConfigDict(ser_json_decimal="string")

    order_id: uuid.UUID
    decision: str
    warehouse_id: uuid.UUID
    batch_id: uuid.UUID
    quantity: Decimal
    restocked: bool
    new_on_hand: Decimal | None = None
    new_available: Decimal | None = None
    notes: str | None = None


class StockReservationRead(BaseModel):
    """Read schema for a stock reservation allocated to an order line item."""

    model_config = ConfigDict(
        from_attributes=True,
        ser_json_decimal="string",
    )

    id: uuid.UUID = Field(..., description="Unique stock reservation UUID")
    order_item_id: uuid.UUID = Field(..., description="Target order item UUID")
    balance_id: uuid.UUID = Field(..., description="Target inventory balance UUID")
    quantity: Decimal = Field(..., description="Reserved quantity (Numeric 14, 3)")
    status: str = Field(..., description="Reservation status: 'active', 'consumed', 'released'")
    created_at: datetime = Field(..., description="Reservation creation timestamp")


# ── Milestone M5 / T-052: Invoices & Shipments Schemas ───────────────────────


class InvoiceRead(BaseModel):
    """Read schema for a billing invoice."""

    model_config = ConfigDict(
        from_attributes=True,
        ser_json_decimal="string",
    )

    id: uuid.UUID
    order_id: uuid.UUID
    customer_id: uuid.UUID | None = None
    invoice_number: str
    total_amount: Decimal
    currency: str = "INR"
    payment_status: str
    payment_method: str | None = None
    payment_reference: str | None = None
    razorpay_order_id: str | None = None
    razorpay_payment_id: str | None = None
    paid_at: datetime | None = None
    notes: str | None = None
    created_at: datetime
    updated_at: datetime


class InvoiceCreate(BaseModel):
    """Payload to issue an invoice for an order."""

    notes: str | None = Field(None, max_length=255, description="Optional invoice remarks.")


class PaymentRecordRequest(BaseModel):
    """Payload to record a payment for an invoice (Rule 91, D-009: simulated payment)."""

    amount: Decimal = Field(
        ..., gt=Decimal("0"), decimal_places=2, description="Paid amount in INR"
    )
    payment_method: str = Field(
        "simulated_upi", max_length=50, description="Simulated payment method"
    )
    payment_reference: str | None = Field(
        None, max_length=128, description="External transaction ID"
    )
    notes: str | None = Field(None, max_length=255)

    model_config = ConfigDict(
        ser_json_decimal="string",
        json_schema_extra={
            "example": {
                "amount": "1250.00",
                "payment_method": "simulated_upi",
                "payment_reference": "UPI-REF-98124019",
            }
        },
    )


class ShipmentEventRead(BaseModel):
    """Read schema for a shipment timeline event."""

    model_config = ConfigDict(
        from_attributes=True,
    )

    id: uuid.UUID
    shipment_id: uuid.UUID
    event_type: str
    location: str | None = None
    description: str
    event_at: datetime


class ShipmentEventCreate(BaseModel):
    """Payload to add a timeline event to a shipment."""

    event_type: str = Field(
        ...,
        description="Event type (manifested, dispatched, in_transit, out_for_delivery, delivered)",
    )
    location: str | None = Field(None, max_length=100, description="Checkpoint location")
    description: str = Field(..., max_length=255, description="Event status description")


class ShipmentRead(BaseModel):
    """Read schema for a logistics shipment."""

    model_config = ConfigDict(
        from_attributes=True,
    )

    id: uuid.UUID
    order_id: uuid.UUID
    shipment_number: str
    carrier: str
    tracking_ref: str | None = None
    status: str
    dispatched_at: datetime | None = None
    delivered_at: datetime | None = None
    notes: str | None = None
    created_at: datetime
    updated_at: datetime
    events: list[ShipmentEventRead] = Field(default_factory=list)


class ShipmentCreate(BaseModel):
    """Payload to create a shipment for an order."""

    carrier: str = Field(
        ..., min_length=1, max_length=100, description="Carrier name (e.g. BlueDart)"
    )
    tracking_ref: str | None = Field(
        None, max_length=128, description="Carrier tracking / consignment reference"
    )
    notes: str | None = Field(None, max_length=255)


class ShipmentStatusUpdateRequest(BaseModel):
    """Payload to advance shipment status."""

    status: str = Field(
        ...,
        description="Target status (in_transit, out_for_delivery, delivered, failed, returned)",
    )
    location: str | None = Field(None, max_length=100)
    description: str | None = Field(None, max_length=255)


class RazorpayOrderCreateResponse(BaseModel):
    """Response from initiating Razorpay Hosted Checkout or Simulator session."""

    order_id: uuid.UUID
    invoice_id: uuid.UUID
    razorpay_order_id: str
    amount_paise: int
    currency: str = "INR"
    key_id: str
    mode: Literal["razorpay_live", "simulator"]
    prefill_name: str | None = None
    prefill_email: str | None = None
    prefill_phone: str | None = None


class RazorpaySimulateRequest(BaseModel):
    """Offline test simulator payload (zero raw card data stored; D-009)."""

    channel: Literal["card", "upi", "netbanking"] = "upi"
    outcome: Literal["success", "failure"] = "success"


class RazorpaySimulateResponse(BaseModel):
    """Result from offline Razorpay Test Simulator."""

    razorpay_order_id: str
    razorpay_payment_id: str | None = None
    razorpay_signature: str | None = None
    channel: str
    outcome: str
    message: str


class RazorpayVerifyRequest(BaseModel):
    """HMAC-SHA256 verification payload returned by Razorpay Checkout or Test Simulator."""

    razorpay_order_id: str = Field(..., min_length=4, max_length=80)
    razorpay_payment_id: str = Field(..., min_length=4, max_length=80)
    razorpay_signature: str = Field(..., min_length=16, max_length=256)
    channel: Literal["card", "upi", "netbanking", "razorpay"] = "razorpay"
