"""Catalog Pydantic schemas for request/response validation."""

import uuid
from datetime import datetime
from decimal import Decimal
from urllib.parse import urlsplit

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _validate_safe_image_url(value: str | None) -> str | None:
    """Accept relative asset paths (/images/...) or http(s) URLs; reject unsafe schemes."""
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if any(ch.isspace() or ord(ch) < 32 for ch in cleaned):
        raise ValueError("image_url must not contain whitespace or control characters.")
    if cleaned.startswith(("//", "/\\")):
        raise ValueError("Protocol-relative image URLs are not permitted.")
    if cleaned.startswith("/"):
        return cleaned
    lowered = cleaned.lower()
    if lowered.startswith(("http://", "https://")):
        parsed = urlsplit(cleaned)
        if not parsed.netloc:
            raise ValueError("HTTP(S) image_url must include a valid host.")
        return cleaned
    raise ValueError("image_url must be a relative path starting with '/' or an http(s) URL.")


# ── Categories ────────────────────────────────────────────────────────────────


class CategoryCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    description: str | None = Field(None, max_length=500)


class CategoryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    description: str | None = None


# ── Variants ──────────────────────────────────────────────────────────────────


class VariantCreate(BaseModel):
    sku: str = Field(..., min_length=3, max_length=50)
    pack_size_g: int = Field(..., gt=0, description="Pack size in grams")
    image_url: str | None = Field(None, max_length=500)
    is_active: bool = True

    @field_validator("image_url")
    @classmethod
    def check_image_url(cls, value: str | None) -> str | None:
        return _validate_safe_image_url(value)


class VariantUpdate(BaseModel):
    pack_size_g: int | None = Field(None, gt=0, description="Pack size in grams")
    image_url: str | None = Field(None, max_length=500)
    is_active: bool | None = None

    @field_validator("image_url")
    @classmethod
    def check_image_url(cls, value: str | None) -> str | None:
        return _validate_safe_image_url(value)


class VariantRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    product_id: uuid.UUID
    sku: str
    pack_size_g: int
    image_url: str | None = None
    is_active: bool
    price: Decimal | None = Field(
        None, description="Resolved unit price for caller's role (FR-CAT-03)"
    )


# ── Products ──────────────────────────────────────────────────────────────────


class ProductCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=200)
    category_id: uuid.UUID
    description: str | None = Field(None, max_length=1000)
    is_active: bool = True
    variants: list[VariantCreate] = []


class ProductUpdate(BaseModel):
    name: str | None = Field(None, min_length=2, max_length=200)
    category_id: uuid.UUID | None = None
    description: str | None = Field(None, max_length=1000)
    is_active: bool | None = None


class ProductRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    category_id: uuid.UUID
    category_name: str | None = None
    description: str | None = None
    is_active: bool
    created_at: datetime
    variants: list[VariantRead] = []


# ── Price Lists ───────────────────────────────────────────────────────────────


class PriceListCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=50)
    description: str | None = Field(None, max_length=200)


class PriceListRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    description: str | None = None


class PriceListItemCreate(BaseModel):
    price_list_id: uuid.UUID | None = None
    variant_id: uuid.UUID
    price: Decimal = Field(..., gt=0, decimal_places=2, description="Fixed precision decimal (B12)")
    valid_from: datetime | None = None


class PriceListItemRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    price_list_id: uuid.UUID
    variant_id: uuid.UUID
    price: Decimal
    valid_from: datetime


class PriceHistoryItemRead(BaseModel):
    model_config = ConfigDict(from_attributes=True, ser_json_decimal="string")

    id: uuid.UUID
    price_list_id: uuid.UUID
    price_list_name: str
    variant_id: uuid.UUID
    price: Decimal
    valid_from: datetime
