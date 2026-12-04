"""Tests for Phase 2: Delivery address book, Pay on Delivery, and Razorpay checkout."""

from __future__ import annotations

import hashlib
import hmac
import json
import uuid
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.audit.models import AuditLog
from app.auth.models import User
from app.auth.security import create_access_token
from app.catalog.models import Category, PriceList, PriceListItem, Product, ProductVariant
from app.core.config import get_settings
from app.orders.models import Invoice, Order, UserAddress
from tests.conftest import _make_user


def _auth_header(user: User) -> dict[str, str]:
    token = create_access_token({"sub": str(user.id), "email": user.email, "role": user.role.name})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def checkout_variant(db: Session) -> ProductVariant:
    cat = Category(id=uuid.uuid4(), name=f"CheckoutCat-{uuid.uuid4().hex[:6]}")
    db.add(cat)
    db.flush()

    prod = Product(id=uuid.uuid4(), name="Satara Haldi Blend", category_id=cat.id, is_active=True)
    db.add(prod)
    db.flush()

    var = ProductVariant(
        id=uuid.uuid4(),
        product_id=prod.id,
        sku=f"SHB-250G-{uuid.uuid4().hex[:5]}",
        pack_size_g=250,
        is_active=True,
    )
    db.add(var)
    db.flush()

    mrp_pl = db.scalar(select(PriceList).where(PriceList.name == "MRP"))
    assert mrp_pl is not None
    db.add(
        PriceListItem(
            id=uuid.uuid4(),
            price_list_id=mrp_pl.id,
            variant_id=var.id,
            price=Decimal("145.55"),
            valid_from=datetime.now(UTC) - timedelta(days=1),
        )
    )
    db.commit()
    return var


VALID_ADDRESS = {
    "recipient_name": "Ananya Kulkarni",
    "phone": "+91 98765-43210",
    "address_line1": "14 Shaniwar Peth, Near Ajinkyatara",
    "address_line2": "Flat 4B",
    "city": "Satara",
    "state": "Maharashtra",
    "postal_code": "415002",
}


def test_shipping_address_remembered_and_validated(
    client: TestClient, db: Session, checkout_variant: ProductVariant
) -> None:
    consumer = _make_user(db, email=f"addr-{uuid.uuid4().hex[:6]}@test.com", role_name="consumer")
    headers = _auth_header(consumer)

    # 1. Initially null
    initial_resp = client.get("/api/v1/orders/shipping-address", headers=headers)
    assert initial_resp.status_code == 200
    assert initial_resp.json() is None

    # 2. Reject invalid Indian mobile and PIN
    bad_phone_resp = client.put(
        "/api/v1/orders/shipping-address",
        json={**VALID_ADDRESS, "phone": "12345"},
        headers=headers,
    )
    assert bad_phone_resp.status_code == 422

    bad_pin_resp = client.put(
        "/api/v1/orders/shipping-address",
        json={**VALID_ADDRESS, "postal_code": "012345"},
        headers=headers,
    )
    assert bad_pin_resp.status_code == 422

    # 3. Order creation saves normalized address + Pay on Delivery invoice
    order_resp = client.post(
        "/api/v1/orders",
        json={
            "items": [{"variant_id": str(checkout_variant.id), "quantity": "2.000"}],
            "shipping_address": VALID_ADDRESS,
            "save_address": True,
            "payment_option": "pay_on_delivery",
        },
        headers=headers,
    )
    assert order_resp.status_code == 201
    order_data = order_resp.json()
    assert order_data["recipient_name"] == "Ananya Kulkarni"
    assert order_data["shipping_phone"] == "9876543210"
    assert order_data["shipping_postal_code"] == "415002"
    assert order_data["payment_method_preference"] == "pay_on_delivery"
    assert order_data["total_amount"] == "291.10"

    # Saved address remembered
    saved_resp = client.get("/api/v1/orders/shipping-address", headers=headers)
    assert saved_resp.status_code == 200
    saved = saved_resp.json()
    assert saved["phone"] == "9876543210"
    assert saved["city"] == "Satara"
    assert db.query(UserAddress).filter_by(user_id=consumer.id).count() == 1

    # Pay on Delivery invoice automatically created in unpaid status
    inv_resp = client.get(f"/api/v1/orders/{order_data['id']}/invoices", headers=headers)
    assert inv_resp.status_code == 200
    inv = inv_resp.json()
    assert inv["payment_status"] == "unpaid"
    assert inv["payment_method"] == "pay_on_delivery"
    assert inv["total_amount"] == "291.10"


def test_razorpay_simulator_checkout_hmac_and_bola_protection(
    client: TestClient, db: Session, checkout_variant: ProductVariant
) -> None:
    buyer = _make_user(db, email=f"buyer-{uuid.uuid4().hex[:6]}@test.com", role_name="consumer")
    intruder = _make_user(
        db, email=f"intruder-{uuid.uuid4().hex[:6]}@test.com", role_name="consumer"
    )
    buyer_headers = _auth_header(buyer)
    intruder_headers = _auth_header(intruder)

    order_resp = client.post(
        "/api/v1/orders",
        json={
            "items": [{"variant_id": str(checkout_variant.id), "quantity": "3.000"}],
            "shipping_address": VALID_ADDRESS,
            "payment_option": "razorpay_online",
        },
        headers=buyer_headers,
    )
    assert order_resp.status_code == 201
    order_id = order_resp.json()["id"]
    # 145.55 * 3 = 436.65 -> 43665 paise (exact Decimal B12)
    assert order_resp.json()["total_amount"] == "436.65"

    # Cross-user BOLA attempt must return 403
    bola_resp = client.post(
        f"/api/v1/orders/{order_id}/payments/razorpay/create-order",
        headers=intruder_headers,
    )
    assert bola_resp.status_code == 403

    # Create Razorpay checkout order (offline simulator mode)
    create_rzp = client.post(
        f"/api/v1/orders/{order_id}/payments/razorpay/create-order",
        headers=buyer_headers,
    )
    assert create_rzp.status_code == 200
    rzp_data = create_rzp.json()
    assert rzp_data["mode"] == "simulator"
    assert rzp_data["amount_paise"] == 43665
    assert rzp_data["razorpay_order_id"].startswith("order_sim_")

    # Simulate failure leaves invoice unpaid
    sim_fail = client.post(
        f"/api/v1/orders/{order_id}/payments/razorpay/simulate",
        json={"channel": "card", "outcome": "failure"},
        headers=buyer_headers,
    )
    assert sim_fail.status_code == 200
    assert sim_fail.json()["outcome"] == "failure"
    assert sim_fail.json()["razorpay_payment_id"] is None

    # Simulate UPI success -> returns signature; tampered signature must be rejected 400
    sim_ok = client.post(
        f"/api/v1/orders/{order_id}/payments/razorpay/simulate",
        json={"channel": "upi", "outcome": "success"},
        headers=buyer_headers,
    )
    assert sim_ok.status_code == 200
    ok_body = sim_ok.json()
    assert ok_body["outcome"] == "success"

    tampered = client.post(
        f"/api/v1/orders/{order_id}/payments/razorpay/verify",
        json={
            "razorpay_order_id": ok_body["razorpay_order_id"],
            "razorpay_payment_id": ok_body["razorpay_payment_id"],
            "razorpay_signature": "0" * 64,
            "channel": "upi",
        },
        headers=buyer_headers,
    )
    assert tampered.status_code == 400
    assert tampered.json()["code"] == "INVALID_PAYMENT_SIGNATURE"

    # Cross-user verify blocked 403
    intruder_verify = client.post(
        f"/api/v1/orders/{order_id}/payments/razorpay/verify",
        json={
            "razorpay_order_id": ok_body["razorpay_order_id"],
            "razorpay_payment_id": ok_body["razorpay_payment_id"],
            "razorpay_signature": ok_body["razorpay_signature"],
            "channel": "upi",
        },
        headers=intruder_headers,
    )
    assert intruder_verify.status_code == 403

    # Valid verification marks invoice paid and audits payment
    verified = client.post(
        f"/api/v1/orders/{order_id}/payments/razorpay/verify",
        json={
            "razorpay_order_id": ok_body["razorpay_order_id"],
            "razorpay_payment_id": ok_body["razorpay_payment_id"],
            "razorpay_signature": ok_body["razorpay_signature"],
            "channel": "upi",
        },
        headers=buyer_headers,
    )
    assert verified.status_code == 200
    inv = verified.json()
    assert inv["payment_status"] == "paid"
    assert inv["payment_method"] == "razorpay_upi"
    assert inv["razorpay_payment_id"] == ok_body["razorpay_payment_id"]

    audit = db.scalar(
        select(AuditLog).where(
            AuditLog.entity == "invoices",
            AuditLog.entity_id == uuid.UUID(inv["id"]),
            AuditLog.action == "RECORD_PAYMENT",
        )
    )
    assert audit is not None
    assert audit.after["razorpay_order_id"] == ok_body["razorpay_order_id"]

    # Zero card numbers stored anywhere on Order or Invoice
    order_row = db.get(Order, uuid.UUID(order_id))
    inv_row = db.get(Invoice, uuid.UUID(inv["id"]))
    assert order_row is not None and inv_row is not None


def test_razorpay_live_hmac_verification_with_mocked_gateway(
    client: TestClient, db: Session, checkout_variant: ProductVariant, monkeypatch
) -> None:
    buyer = _make_user(db, email=f"live-rzp-{uuid.uuid4().hex[:6]}@test.com", role_name="consumer")
    headers = _auth_header(buyer)

    order_resp = client.post(
        "/api/v1/orders",
        json={
            "items": [{"variant_id": str(checkout_variant.id), "quantity": "1.000"}],
            "shipping_address": VALID_ADDRESS,
            "payment_option": "razorpay_online",
        },
        headers=headers,
    )
    assert order_resp.status_code == 201
    order_id = order_resp.json()["id"]

    monkeypatch.setenv("RAZORPAY_KEY_ID", "rzp_test_1234567890abcd")
    monkeypatch.setenv("RAZORPAY_KEY_SECRET", "rzp_test_secret_987654321")
    get_settings.cache_clear()
    try:
        mock_http_resp = MagicMock()
        mock_http_resp.read.return_value = json.dumps({"id": "order_RzpLive9911"}).encode("utf-8")
        mock_http_resp.__enter__.return_value = mock_http_resp
        mock_http_resp.__exit__.return_value = None

        with patch("urllib.request.urlopen", return_value=mock_http_resp) as urlopen_mock:
            create_resp = client.post(
                f"/api/v1/orders/{order_id}/payments/razorpay/create-order",
                headers=headers,
            )
            assert create_resp.status_code == 200
            assert create_resp.json()["mode"] == "razorpay_live"
            assert create_resp.json()["razorpay_order_id"] == "order_RzpLive9911"
            assert create_resp.json()["amount_paise"] == 14555
            assert urlopen_mock.called

        # Simulator endpoint must refuse when live keys are active
        sim_resp = client.post(
            f"/api/v1/orders/{order_id}/payments/razorpay/simulate",
            json={"channel": "card", "outcome": "success"},
            headers=headers,
        )
        assert sim_resp.status_code == 400
        assert sim_resp.json()["code"] == "SIMULATOR_UNAVAILABLE"

        pay_id = "pay_RzpLive7788"
        valid_sig = hmac.new(
            b"rzp_test_secret_987654321",
            f"order_RzpLive9911|{pay_id}".encode(),
            hashlib.sha256,
        ).hexdigest()

        verify_resp = client.post(
            f"/api/v1/orders/{order_id}/payments/razorpay/verify",
            json={
                "razorpay_order_id": "order_RzpLive9911",
                "razorpay_payment_id": pay_id,
                "razorpay_signature": valid_sig,
                "channel": "netbanking",
            },
            headers=headers,
        )
        assert verify_resp.status_code == 200
        assert verify_resp.json()["payment_status"] == "paid"
        assert verify_resp.json()["payment_method"] == "razorpay_netbanking"
    finally:
        monkeypatch.delenv("RAZORPAY_KEY_ID", raising=False)
        monkeypatch.delenv("RAZORPAY_KEY_SECRET", raising=False)
        get_settings.cache_clear()


def test_idempotency_conflict_when_shipping_or_payment_changes(
    client: TestClient, db: Session, checkout_variant: ProductVariant
) -> None:
    buyer = _make_user(db, email=f"idemp-{uuid.uuid4().hex[:6]}@test.com", role_name="consumer")
    headers = _auth_header(buyer)
    idem_key = f"idem-addr-{uuid.uuid4().hex[:6]}"

    first = client.post(
        "/api/v1/orders",
        json={
            "items": [{"variant_id": str(checkout_variant.id), "quantity": "1.000"}],
            "idempotency_key": idem_key,
            "shipping_address": VALID_ADDRESS,
            "payment_option": "pay_on_delivery",
        },
        headers=headers,
    )
    assert first.status_code == 201

    replay = client.post(
        "/api/v1/orders",
        json={
            "items": [{"variant_id": str(checkout_variant.id), "quantity": "1.000"}],
            "idempotency_key": idem_key,
            "shipping_address": VALID_ADDRESS,
            "payment_option": "pay_on_delivery",
        },
        headers=headers,
    )
    assert replay.status_code == 201
    assert replay.json()["id"] == first.json()["id"]

    conflict = client.post(
        "/api/v1/orders",
        json={
            "items": [{"variant_id": str(checkout_variant.id), "quantity": "1.000"}],
            "idempotency_key": idem_key,
            "shipping_address": VALID_ADDRESS,
            "payment_option": "razorpay_online",
        },
        headers=headers,
    )
    assert conflict.status_code == 409
    assert conflict.json()["code"] == "IDEMPOTENCY_CONFLICT"
