"""Add checkout shipping addresses, saved user addresses, and Razorpay invoice metadata.

Revision ID: 0010_checkout_addr_razorpay
Revises: 0009_order_hardening_invoices
Create Date: 2026-12-03 18:00:00.000000
"""

import sqlalchemy as sa
from alembic import op

revision = "0010_checkout_addr_razorpay"
down_revision = "0009_order_hardening_invoices"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "user_addresses",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column(
            "user_id",
            sa.String(36),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("recipient_name", sa.String(120), nullable=False),
        sa.Column("phone", sa.String(20), nullable=False),
        sa.Column("address_line1", sa.String(200), nullable=False),
        sa.Column("address_line2", sa.String(200), nullable=True),
        sa.Column("city", sa.String(100), nullable=False),
        sa.Column("state", sa.String(100), nullable=False),
        sa.Column("postal_code", sa.String(12), nullable=False),
        sa.Column("is_default", sa.Boolean(), nullable=False, server_default=sa.true()),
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
    )
    op.create_index("ix_user_addresses_user_id", "user_addresses", ["user_id"])

    with op.batch_alter_table("orders") as batch_op:
        batch_op.add_column(sa.Column("recipient_name", sa.String(120), nullable=True))
        batch_op.add_column(sa.Column("shipping_phone", sa.String(20), nullable=True))
        batch_op.add_column(sa.Column("shipping_address_line1", sa.String(200), nullable=True))
        batch_op.add_column(sa.Column("shipping_address_line2", sa.String(200), nullable=True))
        batch_op.add_column(sa.Column("shipping_city", sa.String(100), nullable=True))
        batch_op.add_column(sa.Column("shipping_state", sa.String(100), nullable=True))
        batch_op.add_column(sa.Column("shipping_postal_code", sa.String(12), nullable=True))
        batch_op.add_column(sa.Column("payment_method_preference", sa.String(30), nullable=True))
        batch_op.create_check_constraint(
            "ck_orders_payment_method_pref",
            "payment_method_preference IS NULL OR "
            "payment_method_preference IN ('razorpay_online', 'pay_on_delivery')",
        )

    with op.batch_alter_table("invoices") as batch_op:
        batch_op.add_column(sa.Column("razorpay_order_id", sa.String(80), nullable=True))
        batch_op.add_column(sa.Column("razorpay_payment_id", sa.String(80), nullable=True))
        batch_op.create_index("ix_invoices_razorpay_order_id", ["razorpay_order_id"])


def downgrade() -> None:
    with op.batch_alter_table("invoices") as batch_op:
        batch_op.drop_index("ix_invoices_razorpay_order_id")
        batch_op.drop_column("razorpay_payment_id")
        batch_op.drop_column("razorpay_order_id")

    with op.batch_alter_table("orders") as batch_op:
        batch_op.drop_constraint("ck_orders_payment_method_pref", type_="check")
        batch_op.drop_column("payment_method_preference")
        batch_op.drop_column("shipping_postal_code")
        batch_op.drop_column("shipping_state")
        batch_op.drop_column("shipping_city")
        batch_op.drop_column("shipping_address_line2")
        batch_op.drop_column("shipping_address_line1")
        batch_op.drop_column("shipping_phone")
        batch_op.drop_column("recipient_name")

    op.drop_index("ix_user_addresses_user_id", table_name="user_addresses")
    op.drop_table("user_addresses")
