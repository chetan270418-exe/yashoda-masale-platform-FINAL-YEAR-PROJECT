"""Owner-only audit log HTTP endpoint under /api/v1/audit-logs (ui-pages.md #62)."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.audit.models import AuditLog
from app.audit.schemas import AuditLogListResponse, AuditLogRead
from app.auth.dependencies import require_roles
from app.auth.models import User
from app.core.db import get_db

router = APIRouter(prefix="/api/v1/audit-logs", tags=["audit"])

require_audit_owner = require_roles("owner")


@router.get("", response_model=AuditLogListResponse)
def list_audit_logs(
    _owner: Annotated[User, Depends(require_audit_owner)],
    db: Annotated[Session, Depends(get_db)],
    entity: str | None = Query(None, max_length=100, description="Filter by entity table name"),
    action: str | None = Query(None, max_length=100, description="Filter by action code"),
    actor_id: uuid.UUID | None = Query(None, description="Filter by actor user UUID"),
    entity_id: uuid.UUID | None = Query(None, description="Filter by target record UUID"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
) -> AuditLogListResponse:
    """List immutable audit log records, newest first (owner only)."""
    filters = []
    if entity is not None and entity.strip():
        filters.append(AuditLog.entity == entity.strip())
    if action is not None and action.strip():
        filters.append(AuditLog.action == action.strip())
    if actor_id is not None:
        filters.append(AuditLog.actor_id == actor_id)
    if entity_id is not None:
        filters.append(AuditLog.entity_id == entity_id)

    total = db.scalar(select(func.count(AuditLog.id)).where(*filters)) or 0
    rows = db.execute(
        select(
            AuditLog,
            User.email.label("actor_email"),
            User.full_name.label("actor_name"),
        )
        .outerjoin(User, User.id == AuditLog.actor_id)
        .where(*filters)
        .order_by(desc(AuditLog.created_at), desc(AuditLog.id))
        .limit(limit)
        .offset(offset)
    ).all()

    items = [
        AuditLogRead(
            id=row.AuditLog.id,
            actor_id=row.AuditLog.actor_id,
            actor_email=row.actor_email,
            actor_name=row.actor_name,
            action=row.AuditLog.action,
            entity=row.AuditLog.entity,
            entity_id=row.AuditLog.entity_id,
            before=row.AuditLog.before,
            after=row.AuditLog.after,
            created_at=row.AuditLog.created_at,
        )
        for row in rows
    ]
    return AuditLogListResponse(total=total, limit=limit, offset=offset, items=items)
