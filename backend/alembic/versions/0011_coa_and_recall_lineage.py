"""Add forecast WAPE column, COA analyses, batch-material-lot lineage, and recall investigations.

Revision ID: 0011_coa_and_recall_lineage
Revises: 0010_checkout_addr_razorpay
Create Date: 2026-12-03 18:10:00.000000
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0011_coa_and_recall_lineage"
down_revision = "0010_checkout_addr_razorpay"
branch_labels = None
depends_on = None


def upgrade() -> None:
    json_type = sa.JSON().with_variant(postgresql.JSONB, "postgresql")

    with op.batch_alter_table("forecast_evaluations") as batch_op:
        batch_op.add_column(sa.Column("wape", sa.Numeric(12, 4), nullable=True))

    op.create_table(
        "batch_material_lots",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column(
            "batch_id",
            sa.String(36),
            sa.ForeignKey("production_batches.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "material_lot_id",
            sa.String(36),
            sa.ForeignKey("material_lots.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("quantity_used", sa.Numeric(14, 3), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column(
            "created_by",
            sa.String(36),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.CheckConstraint("quantity_used > 0", name="ck_batch_material_lots_qty_positive"),
        sa.UniqueConstraint("batch_id", "material_lot_id", name="uq_batch_material_lot"),
    )
    op.create_index("ix_batch_material_lots_batch_id", "batch_material_lots", ["batch_id"])
    op.create_index(
        "ix_batch_material_lots_material_lot_id", "batch_material_lots", ["material_lot_id"]
    )

    op.create_table(
        "coa_analyses",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column(
            "batch_id",
            sa.String(36),
            sa.ForeignKey("production_batches.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "supplier_id",
            sa.String(36),
            sa.ForeignKey("suppliers.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("original_filename", sa.String(255), nullable=False),
        sa.Column("stored_filename", sa.String(255), nullable=False),
        sa.Column("content_type", sa.String(80), nullable=False),
        sa.Column("file_size_bytes", sa.Integer(), nullable=False),
        sa.Column("file_sha256", sa.String(64), nullable=False),
        sa.Column("extracted_data", json_type, nullable=False),
        sa.Column("threshold_comparison", json_type, nullable=False),
        sa.Column("ai_summary", sa.Text(), nullable=False),
        sa.Column(
            "overall_status",
            sa.String(30),
            nullable=False,
            server_default="review_required",
        ),
        sa.Column("safety_warning", sa.Text(), nullable=False),
        sa.Column(
            "uploaded_by",
            sa.String(36),
            sa.ForeignKey("users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "reviewed_by",
            sa.String(36),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("review_remarks", sa.Text(), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.CheckConstraint(
            "file_size_bytes > 0 AND file_size_bytes <= 5242880",
            name="ck_coa_analyses_file_size_bounds",
        ),
        sa.CheckConstraint(
            "overall_status IN ('review_required', 'approved', 'rejected')",
            name="ck_coa_analyses_status",
        ),
    )
    op.create_index("ix_coa_analyses_batch_id", "coa_analyses", ["batch_id"])
    op.create_index("ix_coa_analyses_supplier_id", "coa_analyses", ["supplier_id"])
    op.create_index("ix_coa_analyses_uploaded_by", "coa_analyses", ["uploaded_by"])

    op.create_table(
        "recall_investigations",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("recall_code", sa.String(60), nullable=False, unique=True),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("trigger_type", sa.String(30), nullable=False),
        sa.Column("trigger_id", sa.String(36), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("severity", sa.String(20), nullable=False, server_default="high"),
        sa.Column("status", sa.String(30), nullable=False, server_default="draft"),
        sa.Column("trace_graph", json_type, nullable=False),
        sa.Column("impact_summary", json_type, nullable=False),
        sa.Column("ai_report", sa.Text(), nullable=False),
        sa.Column("notification_drafts", json_type, nullable=False),
        sa.Column(
            "created_by",
            sa.String(36),
            sa.ForeignKey("users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "approved_by",
            sa.String(36),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("approved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("approval_notes", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.CheckConstraint(
            "trigger_type IN ('material_lot', 'production_batch', 'supplier')",
            name="ck_recall_trigger_type",
        ),
        sa.CheckConstraint(
            "severity IN ('low', 'medium', 'high', 'critical')",
            name="ck_recall_severity",
        ),
        sa.CheckConstraint(
            "status IN ('draft', 'approved', 'notifications_sent', 'closed', 'cancelled')",
            name="ck_recall_status",
        ),
    )
    op.create_index(
        "ix_recall_investigations_recall_code", "recall_investigations", ["recall_code"]
    )
    op.create_index("ix_recall_investigations_trigger_id", "recall_investigations", ["trigger_id"])
    op.create_index("ix_recall_investigations_created_by", "recall_investigations", ["created_by"])


def downgrade() -> None:
    op.drop_index("ix_recall_investigations_created_by", table_name="recall_investigations")
    op.drop_index("ix_recall_investigations_trigger_id", table_name="recall_investigations")
    op.drop_index("ix_recall_investigations_recall_code", table_name="recall_investigations")
    op.drop_table("recall_investigations")

    op.drop_index("ix_coa_analyses_uploaded_by", table_name="coa_analyses")
    op.drop_index("ix_coa_analyses_supplier_id", table_name="coa_analyses")
    op.drop_index("ix_coa_analyses_batch_id", table_name="coa_analyses")
    op.drop_table("coa_analyses")

    op.drop_index("ix_batch_material_lots_material_lot_id", table_name="batch_material_lots")
    op.drop_index("ix_batch_material_lots_batch_id", table_name="batch_material_lots")
    op.drop_table("batch_material_lots")

    with op.batch_alter_table("forecast_evaluations") as batch_op:
        batch_op.drop_column("wape")
