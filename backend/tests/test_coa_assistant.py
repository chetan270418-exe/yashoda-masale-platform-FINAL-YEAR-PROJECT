"""Tests for Phase 4 (B): AI Quality Intelligence Assistant (Supplier COA upload + QC review)."""

from __future__ import annotations

import base64
import uuid
from datetime import date, timedelta
from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.auth.models import User
from app.auth.security import create_access_token
from app.catalog.models import Category, Product, ProductVariant
from app.inventory.models import ProductionBatch
from app.procurement.models import Supplier
from app.production import service as production_service
from app.production.models import QualityCheck
from app.production.schemas import QualityParameterCreate
from tests.conftest import _make_user


def _auth_header(user: User) -> dict[str, str]:
    token = create_access_token({"sub": str(user.id), "email": user.email, "role": user.role.name})
    return {"Authorization": f"Bearer {token}"}


def _build_synthetic_pdf(text_lines: list[str]) -> bytes:
    content = "\n".join(text_lines)
    return (
        b"%PDF-1.4\n"
        b"1 0 obj << /Type /Catalog >> endobj\n"
        b"2 0 obj << /Length 200 >>\n"
        b"stream\n" + content.encode("utf-8") + b"\nendstream\nendobj\n%%EOF"
    )


def test_coa_magic_byte_and_size_validation(
    client: TestClient, db: Session, tmp_path, monkeypatch
) -> None:
    monkeypatch.setenv("COA_UPLOAD_DIR", str(tmp_path / "coa"))
    from app.core.config import get_settings

    get_settings.cache_clear()
    try:
        factory = _make_user(
            db, email=f"coa-fac-{uuid.uuid4().hex[:6]}@test.com", role_name="factory"
        )
        dealer = _make_user(
            db, email=f"coa-dlr-{uuid.uuid4().hex[:6]}@test.com", role_name="dealer"
        )

        # Dealer cannot upload COA
        forbidden = client.post(
            "/api/v1/production/coa/analyze",
            json={
                "filename": "coa.pdf",
                "content_base64": base64.b64encode(b"%PDF-1.4\nSample").decode(),
            },
            headers=_auth_header(dealer),
        )
        assert forbidden.status_code == 403

        # Spoofed executable pretending to be PDF
        spoofed = client.post(
            "/api/v1/production/coa/analyze",
            json={
                "filename": "fake.pdf",
                "content_type": "application/pdf",
                "content_base64": base64.b64encode(b"MZ\x90\x00not a pdf").decode(),
            },
            headers=_auth_header(factory),
        )
        assert spoofed.status_code == 400
        assert spoofed.json()["code"] == "INVALID_FILE_SIGNATURE"

        # Exceeding 5 MB fails cleanly
        oversize = b"%PDF-1.4\n" + (b"A" * (5 * 1024 * 1024 + 32))
        too_big = client.post(
            "/api/v1/production/coa/analyze",
            json={
                "filename": "huge.pdf",
                "content_base64": base64.b64encode(oversize).decode(),
            },
            headers=_auth_header(factory),
        )
        assert too_big.status_code == 400
        assert too_big.json()["code"] == "FILE_TOO_LARGE"
    finally:
        monkeypatch.delenv("COA_UPLOAD_DIR", raising=False)
        get_settings.cache_clear()


def test_coa_pdf_extraction_threshold_comparison_and_human_review(
    client: TestClient, db: Session, tmp_path, monkeypatch
) -> None:
    monkeypatch.setenv("COA_UPLOAD_DIR", str(tmp_path / "coa"))
    from app.core.config import get_settings

    get_settings.cache_clear()
    try:
        factory = _make_user(
            db, email=f"coa-qc-{uuid.uuid4().hex[:6]}@test.com", role_name="factory"
        )
        headers = _auth_header(factory)

        # Configure one bounded parameter (MOISTURE: 2..10%) and one placeholder (CURCUMIN)
        production_service.create_quality_parameter(
            db,
            QualityParameterCreate(
                code="MOISTURE",
                name="Moisture Content",
                unit="%",
                min_value=Decimal("2.0000"),
                max_value=Decimal("10.0000"),
                is_placeholder=False,
            ),
            actor_id=factory.id,
        )
        production_service.create_quality_parameter(
            db,
            QualityParameterCreate(
                code="CURCUMIN",
                name="Curcumin Content (placeholder)",
                unit="%",
                is_placeholder=True,
            ),
            actor_id=factory.id,
        )

        cat = Category(id=uuid.uuid4(), name=f"CoaCat-{uuid.uuid4().hex[:5]}")
        db.add(cat)
        db.flush()
        prod = Product(id=uuid.uuid4(), name="Salem Turmeric", category_id=cat.id)
        db.add(prod)
        db.flush()
        var = ProductVariant(
            id=uuid.uuid4(), product_id=prod.id, sku=f"ST-{uuid.uuid4().hex[:5]}", pack_size_g=250
        )
        db.add(var)
        db.flush()
        batch = ProductionBatch(
            id=uuid.uuid4(),
            batch_code=f"BATCH-COA-{uuid.uuid4().hex[:5]}",
            variant_id=var.id,
            status="quality_pending",
            manufactured_at=date.today() - timedelta(days=2),
            expiry_date=date.today() + timedelta(days=300),
        )
        supplier = Supplier(
            id=uuid.uuid4(), code=f"SUP-{uuid.uuid4().hex[:5]}", name="Satara Spice Labs Co-op"
        )
        db.add_all([batch, supplier])
        db.commit()

        pdf_bytes = _build_synthetic_pdf(
            [
                "Certificate of Analysis",
                "Product: Salem Turmeric Powder",
                "Supplier: Satara Spice Labs Co-op",
                f"Batch Code: {batch.batch_code}",
                "Test Date: 2026-12-01",
                "Expiry Date: 2027-12-01",
                "Laboratory: Sahyadri Analytical Lab",
                "Accreditation: NABL TC-8812",
                "Moisture Content: 8.4 %",
                "Curcumin Content: 3.6 %",
                "Aflatoxin Total: Not Detected",
                "Salmonella: Absent",
            ]
        )
        analyze_resp = client.post(
            "/api/v1/production/coa/analyze",
            json={
                "filename": "../../satara_coa.pdf",
                "content_type": "application/pdf",
                "content_base64": base64.b64encode(pdf_bytes).decode(),
                "batch_id": str(batch.id),
                "supplier_id": str(supplier.id),
            },
            headers=headers,
        )
        assert analyze_resp.status_code == 201
        data = analyze_resp.json()
        assert data["overall_status"] == "review_required"
        assert data["original_filename"] == "satara_coa.pdf"
        assert data["extracted_data"]["product"] == "Salem Turmeric Powder"
        assert data["extracted_data"]["lab_name"] == "Sahyadri Analytical Lab"
        assert len(data["extracted_data"]["contaminants"]) >= 2

        comp_by_code = {c["code"]: c for c in data["threshold_comparison"]}
        assert comp_by_code["MOISTURE"]["comparison_status"] == "within_limit"
        # Placeholder parameter NEVER auto-passes (D-032)
        assert comp_by_code["CURCUMIN"]["comparison_status"] == "placeholder_unconfirmed"

        # Mandatory human QC approval can optionally record QualityCheck rows
        review_resp = client.post(
            f"/api/v1/production/coa/{data['id']}/review",
            json={
                "decision": "approved",
                "review_remarks": "Verified physical NABL certificate against batch sample.",
                "record_quality_checks": True,
            },
            headers=headers,
        )
        assert review_resp.status_code == 200
        assert review_resp.json()["overall_status"] == "approved"

        checks = db.query(QualityCheck).filter_by(batch_id=batch.id).all()
        assert len(checks) == 2
        by_param_passed = {c.measured_value: c.passed for c in checks}
        assert by_param_passed[Decimal("8.4000")] is True
        assert by_param_passed[Decimal("3.6000")] is None
    finally:
        monkeypatch.delenv("COA_UPLOAD_DIR", raising=False)
        get_settings.cache_clear()


def test_coa_image_upload_flags_incomplete_and_never_declares_safety(
    client: TestClient, db: Session, tmp_path, monkeypatch
) -> None:
    monkeypatch.setenv("COA_UPLOAD_DIR", str(tmp_path / "coa"))
    from app.core.config import get_settings

    get_settings.cache_clear()
    try:
        owner = _make_user(db, email=f"coa-img-{uuid.uuid4().hex[:6]}@test.com", role_name="owner")
        png_stub = (
            b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01"
            b"\x00\x00\x00\x01\x08\x02\x00\x00\x00"
        )
        resp = client.post(
            "/api/v1/production/coa/analyze",
            json={
                "filename": "lab_photo.png",
                "content_type": "image/png",
                "content_base64": base64.b64encode(png_stub).decode(),
            },
            headers=_auth_header(owner),
        )
        assert resp.status_code == 201
        body = resp.json()
        assert body["overall_status"] == "review_required"
        assert body["extracted_data"]["incomplete_document"] is True
        assert "Never declare food safety" in body["safety_warning"]
    finally:
        monkeypatch.delenv("COA_UPLOAD_DIR", raising=False)
        get_settings.cache_clear()
