"""Pydantic schemas for owner audit log reads."""

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict


class AuditLogRead(BaseModel):
    """Single immutable audit trail entry."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    actor_id: uuid.UUID | None = None
    actor_email: str | None = None
    actor_name: str | None = None
    action: str
    entity: str
    entity_id: uuid.UUID | None = None
    before: dict[str, Any] | None = None
    after: dict[str, Any] | None = None
    created_at: datetime


class AuditLogListResponse(BaseModel):
    """Paginated newest-first audit log response."""

    total: int
    limit: int
    offset: int
    items: list[AuditLogRead]
