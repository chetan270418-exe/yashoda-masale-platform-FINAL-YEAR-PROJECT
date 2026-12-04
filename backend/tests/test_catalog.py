"""Catalog module tests (T-023).

Covers:
- Category CRUD and permissions (owner only for create)
- Product & Variant creation with duplicate SKU prevention
- Role-based price resolution (B9, FR-CAT-03)
  - Consumer / Anonymous sees MRP
  - Dealer sees DEALER price
  - Distributor sees DISTRIBUTOR price
  - Dealer cannot see distributor price
- Price update writes to audit log (FR-AUTH-05)
- Money decimal precision (B12)
"""

from decimal import Decimal

from app.audit.models import AuditLog
from app.auth.security import create_access_token
from app.catalog import service
from app.catalog.models import Category, PriceList, PriceListItem, Product, ProductVariant
from tests.conftest import _make_user


def _setup_spice_catalog(db):
    """Helper fixture: create category, product, variants and 3 price tiers."""
    cat = Category(name="Blended Masalas", description="Aromatic blends")
    db.add(cat)
    db.flush()

    prod = Product(name="Garam Masala", category_id=cat.id, description="Signature warm blend")
    db.add(prod)
    db.flush()

    v100 = ProductVariant(product_id=prod.id, sku="GM-100G", pack_size_g=100)
    v500 = ProductVariant(product_id=prod.id, sku="GM-500G", pack_size_g=500)
    db.add_all([v100, v500])
    db.flush()

    mrp_pl = db.query(PriceList).filter_by(name="MRP").first()
    dealer_pl = db.query(PriceList).filter_by(name="DEALER").first()
    dist_pl = db.query(PriceList).filter_by(name="DISTRIBUTOR").first()

    # Prices for 100g: MRP=85.00, Dealer=68.00, Dist=60.00
    db.add(PriceListItem(price_list_id=mrp_pl.id, variant_id=v100.id, price=Decimal("85.00")))
    db.add(PriceListItem(price_list_id=dealer_pl.id, variant_id=v100.id, price=Decimal("68.00")))
    db.add(PriceListItem(price_list_id=dist_pl.id, variant_id=v100.id, price=Decimal("60.00")))

    # Prices for 500g: MRP=395.00, Dealer=316.00, Dist=280.00
    db.add(PriceListItem(price_list_id=mrp_pl.id, variant_id=v500.id, price=Decimal("395.00")))
    db.add(PriceListItem(price_list_id=dealer_pl.id, variant_id=v500.id, price=Decimal("316.00")))
    db.add(PriceListItem(price_list_id=dist_pl.id, variant_id=v500.id, price=Decimal("280.00")))

    db.commit()
    return prod, v100, v500


# ── Category Tests ────────────────────────────────────────────────────────────


def test_public_can_list_categories(client, db):
    db.add(Category(name="Whole Spices"))
    db.commit()

    r = client.get("/api/v1/categories")
    assert r.status_code == 200
    names = [c["name"] for c in r.json()]
    assert "Whole Spices" in names


def test_owner_can_create_category(client, db):
    owner = _make_user(db, email="cat_owner@test.com", role_name="owner")
    token = create_access_token({"sub": str(owner.id), "role": "owner"})

    r = client.post(
        "/api/v1/categories",
        headers={"Authorization": f"Bearer {token}"},
        json={"name": "Pure Spices", "description": "Single-ingredient powders"},
    )
    assert r.status_code == 201
    assert r.json()["name"] == "Pure Spices"


def test_consumer_cannot_create_category(client, db):
    consumer = _make_user(db, email="cat_consumer@test.com", role_name="consumer")
    token = create_access_token({"sub": str(consumer.id), "role": "consumer"})

    r = client.post(
        "/api/v1/categories",
        headers={"Authorization": f"Bearer {token}"},
        json={"name": "Illegal Cat"},
    )
    assert r.status_code == 403


# ── Product & Variant Creation ────────────────────────────────────────────────


def test_owner_can_create_product_with_variants(client, db):
    owner = _make_user(db, email="prod_owner@test.com", role_name="owner")
    token = create_access_token({"sub": str(owner.id), "role": "owner"})

    cat = Category(name="Blended")
    db.add(cat)
    db.commit()

    r = client.post(
        "/api/v1/products",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "name": "Chana Masala",
            "category_id": str(cat.id),
            "description": "Tangy chickpea blend",
            "variants": [
                {"sku": "CM-100G", "pack_size_g": 100},
                {"sku": "CM-250G", "pack_size_g": 250},
            ],
        },
    )
    assert r.status_code == 201
    data = r.json()
    assert data["name"] == "Chana Masala"
    assert len(data["variants"]) == 2
    assert {v["sku"] for v in data["variants"]} == {"CM-100G", "CM-250G"}


def test_duplicate_sku_rejected(client, db):
    owner = _make_user(db, email="dup_owner@test.com", role_name="owner")
    token = create_access_token({"sub": str(owner.id), "role": "owner"})

    cat = Category(name="Blended 2")
    db.add(cat)
    db.commit()

    # Create first product with SKU
    client.post(
        "/api/v1/products",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "name": "Blend A",
            "category_id": str(cat.id),
            "variants": [{"sku": "UNIQUE-SKU", "pack_size_g": 100}],
        },
    )

    # Attempt to create duplicate SKU on another product
    r = client.post(
        "/api/v1/products",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "name": "Blend B",
            "category_id": str(cat.id),
            "variants": [{"sku": "UNIQUE-SKU", "pack_size_g": 250}],
        },
    )
    assert r.status_code == 409
    assert r.json()["code"] == "DUPLICATE_SKU"


# ── Role-based Price Resolution (B9, FR-CAT-03) ───────────────────────────────


def test_anonymous_browsing_sees_mrp(client, db):
    prod, v100, v500 = _setup_spice_catalog(db)

    r = client.get("/api/v1/products")
    assert r.status_code == 200
    products = r.json()
    assert len(products) >= 1

    gm = next(p for p in products if p["id"] == str(prod.id))
    prices_by_sku = {v["sku"]: Decimal(str(v["price"])) for v in gm["variants"]}

    # Anonymous user must see MRP
    assert prices_by_sku["GM-100G"] == Decimal("85.00")
    assert prices_by_sku["GM-500G"] == Decimal("395.00")


def test_consumer_sees_mrp(client, db):
    prod, v100, _ = _setup_spice_catalog(db)
    consumer = _make_user(db, email="consumer_browse@test.com", role_name="consumer")
    token = create_access_token({"sub": str(consumer.id), "role": "consumer"})

    r = client.get("/api/v1/products", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200
    gm = next(p for p in r.json() if p["id"] == str(prod.id))
    v100_data = next(v for v in gm["variants"] if v["sku"] == "GM-100G")

    assert Decimal(str(v100_data["price"])) == Decimal("85.00")


def test_dealer_sees_dealer_price_and_not_distributor(client, db):
    """B9: Server resolves DEALER price. Dealer must NEVER see distributor price."""
    prod, v100, v500 = _setup_spice_catalog(db)
    dealer = _make_user(db, email="dealer_browse@test.com", role_name="dealer")
    token = create_access_token({"sub": str(dealer.id), "role": "dealer"})

    r = client.get("/api/v1/products", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200
    gm = next(p for p in r.json() if p["id"] == str(prod.id))
    prices_by_sku = {v["sku"]: Decimal(str(v["price"])) for v in gm["variants"]}

    # Dealer must see 68.00 and 316.00 (NOT distributor 60.00 / 280.00, NOT MRP 85.00)
    assert prices_by_sku["GM-100G"] == Decimal("68.00")
    assert prices_by_sku["GM-500G"] == Decimal("316.00")


def test_distributor_sees_distributor_price(client, db):
    prod, v100, v500 = _setup_spice_catalog(db)
    distributor = _make_user(db, email="dist_browse@test.com", role_name="distributor")
    token = create_access_token({"sub": str(distributor.id), "role": "distributor"})

    r = client.get("/api/v1/products", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200
    gm = next(p for p in r.json() if p["id"] == str(prod.id))
    prices_by_sku = {v["sku"]: Decimal(str(v["price"])) for v in gm["variants"]}

    # Distributor must see 60.00 and 280.00
    assert prices_by_sku["GM-100G"] == Decimal("60.00")
    assert prices_by_sku["GM-500G"] == Decimal("280.00")


def test_single_product_lookup_resolves_dealer_price(client, db):
    prod, v100, _ = _setup_spice_catalog(db)
    dealer = _make_user(db, email="dealer_single@test.com", role_name="dealer")
    token = create_access_token({"sub": str(dealer.id), "role": "dealer"})

    r = client.get(f"/api/v1/products/{prod.id}", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200
    gm = r.json()
    v100_data = next(v for v in gm["variants"] if v["sku"] == "GM-100G")
    assert Decimal(str(v100_data["price"])) == Decimal("68.00")


def test_deactivated_dealer_falls_back_to_mrp(client, db):
    """Item 5: Deactivated dealers are treated as anonymous and see MRP, not DEALER price."""
    prod, v100, _ = _setup_spice_catalog(db)
    dealer = _make_user(db, email="deactivated_dealer@test.com", role_name="dealer")
    token = create_access_token({"sub": str(dealer.id), "role": "dealer"})

    # Deactivate dealer
    dealer.is_active = False
    db.commit()

    r = client.get("/api/v1/products", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200
    gm = next(p for p in r.json() if p["id"] == str(prod.id))
    v100_data = next(v for v in gm["variants"] if v["sku"] == "GM-100G")

    # Must resolve to MRP 85.00, NOT Dealer 68.00
    assert Decimal(str(v100_data["price"])) == Decimal("85.00")


# ── Price Update and Audit Log ────────────────────────────────────────────────


def test_price_update_creates_audit_log(client, db):
    """FR-AUTH-05: Price changes must be logged in audit_logs."""
    _, v100, _ = _setup_spice_catalog(db)
    owner = _make_user(db, email="price_changer@test.com", role_name="owner")
    token = create_access_token({"sub": str(owner.id), "role": "owner"})

    # Update MRP price from 85.00 to 89.00
    r = client.put(
        f"/api/v1/products/variants/{v100.id}/prices/MRP",
        headers={"Authorization": f"Bearer {token}"},
        json={"price": "89.00"},
    )
    assert r.status_code == 200

    # Verify audit log recorded the action
    audit = (
        db.query(AuditLog)
        .filter_by(action="UPDATE_PRICE")
        .order_by(AuditLog.created_at.desc())
        .first()
    )
    assert audit is not None
    assert audit.actor_id == owner.id
    assert audit.before["price"] == "85.00"
    assert audit.after["price"] == "89.00"

    # Verify the new price resolves on subsequent query
    updated_price = service.get_product_for_user(db, v100.product_id, role_name="consumer")
    v100_read = next(v for v in updated_price.variants if v.sku == "GM-100G")
    assert v100_read.price == Decimal("89.00")


# ── Images, Search, Price Lists & History ─────────────────────────────────────


def test_seed_catalog_populates_existing_local_product_images(db):
    """seed_catalog sets image_url to existing local images and backfills missing image_url."""
    from pathlib import Path

    from scripts.seed_catalog import PRODUCTS, seed_catalog

    seed_catalog(db)

    repo_root = Path(__file__).resolve().parents[2]
    for prod_data in PRODUCTS:
        for var_data in prod_data["variants"]:
            variant = db.query(ProductVariant).filter_by(sku=var_data["sku"]).one()
            assert variant.image_url is not None
            assert variant.image_url.startswith("/images/")
            asset_path = repo_root / "frontend" / "public" / variant.image_url.lstrip("/")
            assert asset_path.is_file(), f"Missing frontend image asset: {asset_path}"

    # Clear one variant's image_url and set a custom one on another, then re-seed
    gm100 = db.query(ProductVariant).filter_by(sku="GM-100G").one()
    gm250 = db.query(ProductVariant).filter_by(sku="GM-250G").one()
    gm100.image_url = None
    gm250.image_url = "/images/custom-pack.jpg"
    db.commit()

    seed_catalog(db)
    db.refresh(gm100)
    db.refresh(gm250)
    assert gm100.image_url is not None
    assert gm250.image_url == "/images/custom-pack.jpg"


def test_variant_update_image_search_and_price_history(client, db):
    """Cover PATCH /products/variants/{id}, ?q= & include_inactive, and B9 price-history."""
    prod, v100, v500 = _setup_spice_catalog(db)
    v500.is_active = False
    inactive_prod = Product(
        name="Secret Inactive Spice", category_id=prod.category_id, is_active=False
    )
    db.add(inactive_prod)
    db.commit()

    owner = _make_user(db, email="cat_admin@test.com", role_name="owner")
    factory = _make_user(db, email="cat_factory@test.com", role_name="factory")
    dealer = _make_user(db, email="cat_dealer@test.com", role_name="dealer")
    owner_h = {
        "Authorization": f"Bearer {create_access_token({'sub': str(owner.id), 'role': 'owner'})}"
    }
    factory_token = create_access_token({"sub": str(factory.id), "role": "factory"})
    factory_h = {"Authorization": f"Bearer {factory_token}"}
    dealer_h = {
        "Authorization": f"Bearer {create_access_token({'sub': str(dealer.id), 'role': 'dealer'})}"
    }

    # 1. Owner updates variant image_url; unsafe scheme rejected; non-owner forbidden
    bad_img = client.patch(
        f"/api/v1/products/variants/{v100.id}",
        headers=owner_h,
        json={"image_url": "javascript:alert(1)"},
    )
    assert bad_img.status_code == 422

    assert (
        client.patch(
            f"/api/v1/products/variants/{v100.id}",
            headers=dealer_h,
            json={"image_url": "/images/gallery/gallery-02-black-bowls.jpg"},
        ).status_code
        == 403
    )

    patch_ok = client.patch(
        f"/api/v1/products/variants/{v100.id}",
        headers=owner_h,
        json={"image_url": "/images/gallery/gallery-02-black-bowls.jpg"},
    )
    assert patch_ok.status_code == 200
    assert patch_ok.json()["image_url"] == "/images/gallery/gallery-02-black-bowls.jpg"

    # 2. Search ?q= by SKU and name; include_inactive restricted to owner/factory
    by_sku = client.get("/api/v1/products?q=GM-100G")
    assert by_sku.status_code == 200
    assert len(by_sku.json()) == 1
    assert [v["sku"] for v in by_sku.json()[0]["variants"]] == ["GM-100G"]

    no_match = client.get("/api/v1/products?q=100%25_nonexistent")
    assert no_match.status_code == 200
    assert no_match.json() == []

    # Inactive variant SKU must NOT match public ?q= search, only staff include_inactive=true
    inactive_sku_pub = client.get("/api/v1/products?q=GM-500G")
    assert inactive_sku_pub.status_code == 200
    assert inactive_sku_pub.json() == []
    inactive_sku_staff = client.get(
        "/api/v1/products?q=GM-500G&include_inactive=true", headers=factory_h
    )
    assert inactive_sku_staff.status_code == 200
    assert len(inactive_sku_staff.json()) == 1

    # Additional unsafe image_url cases and null-only PATCH validation
    for bad_url in ("/\\evil.com/x.jpg", "http://", "https://a.com/x\r\ny"):
        assert (
            client.patch(
                f"/api/v1/products/variants/{v100.id}",
                headers=owner_h,
                json={"image_url": bad_url},
            ).status_code
            == 422
        )

    audit_before = db.query(AuditLog).filter_by(action="UPDATE_VARIANT", entity_id=v100.id).count()
    null_noop = client.patch(
        f"/api/v1/products/variants/{v100.id}",
        headers=owner_h,
        json={"pack_size_g": None},
    )
    assert null_noop.status_code == 400
    assert null_noop.json()["code"] == "NO_CHANGES_PROVIDED"
    assert (
        db.query(AuditLog).filter_by(action="UPDATE_VARIANT", entity_id=v100.id).count()
        == audit_before
    )

    # Explicitly clearing image_url with null remains valid
    clear_img = client.patch(
        f"/api/v1/products/variants/{v100.id}",
        headers=owner_h,
        json={"image_url": None},
    )
    assert clear_img.status_code == 200
    assert clear_img.json()["image_url"] is None

    # Dealer passing include_inactive=true still sees ONLY active products/variants
    dealer_inc = client.get("/api/v1/products?include_inactive=true", headers=dealer_h)
    assert dealer_inc.status_code == 200
    assert all(p["is_active"] for p in dealer_inc.json())
    assert all(v["is_active"] for p in dealer_inc.json() for v in p["variants"])

    # Factory passing include_inactive=true sees inactive products & variants
    factory_inc = client.get("/api/v1/products?include_inactive=true", headers=factory_h)
    assert factory_inc.status_code == 200
    assert any(p["name"] == "Secret Inactive Spice" for p in factory_inc.json())

    # 3. Price lists & price history RBAC (B9)
    assert client.get("/api/v1/price-lists").status_code == 401
    assert client.get("/api/v1/price-lists", headers=dealer_h).status_code == 403
    pl_resp = client.get("/api/v1/price-lists", headers=factory_h)
    assert pl_resp.status_code == 200
    assert {pl["name"] for pl in pl_resp.json()} >= {"MRP", "DEALER", "DISTRIBUTOR"}

    # Update MRP twice to generate history
    client.put(
        f"/api/v1/products/variants/{v100.id}/prices/MRP",
        headers=owner_h,
        json={"price": "91.00"},
    )
    assert (
        client.get(
            f"/api/v1/products/variants/{v100.id}/prices/history", headers=dealer_h
        ).status_code
        == 403
    )
    hist_resp = client.get(
        f"/api/v1/products/variants/{v100.id}/prices/history?price_list_name=MRP",
        headers=owner_h,
    )
    assert hist_resp.status_code == 200
    hist = hist_resp.json()
    assert len(hist) == 2
    assert hist[0]["price"] == "91.00"
    assert hist[1]["price"] == "85.00"


# ── Owner Product Editing & Variant Creation ─────────────────────────────────


def test_owner_can_edit_product_and_non_owner_is_forbidden(client, db):
    """Owner can edit product name, category, description (including clear), and active state."""
    import uuid

    prod, _, _ = _setup_spice_catalog(db)
    new_cat = Category(name="Signature Roasted")
    db.add(new_cat)
    db.commit()

    owner = _make_user(db, email="edit_owner@test.com", role_name="owner")
    dealer = _make_user(db, email="edit_dealer@test.com", role_name="dealer")
    owner_h = {
        "Authorization": f"Bearer {create_access_token({'sub': str(owner.id), 'role': 'owner'})}"
    }
    dealer_h = {
        "Authorization": f"Bearer {create_access_token({'sub': str(dealer.id), 'role': 'dealer'})}"
    }

    # Non-owner cannot edit product or create variants
    assert (
        client.patch(
            f"/api/v1/products/{prod.id}",
            headers=dealer_h,
            json={"name": "Unauthorized Edit"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/products/{prod.id}/variants",
            headers=dealer_h,
            json={"sku": "GM-1KG", "pack_size_g": 1000},
        ).status_code
        == 403
    )

    # Nonexistent category returns 404 instead of DB FK 500
    bad_cat = client.patch(
        f"/api/v1/products/{prod.id}",
        headers=owner_h,
        json={"category_id": str(uuid.uuid4())},
    )
    assert bad_cat.status_code == 404
    assert bad_cat.json()["code"] == "CATEGORY_NOT_FOUND"

    # Empty or null-only non-description update returns 400 NO_CHANGES_PROVIDED
    noop = client.patch(
        f"/api/v1/products/{prod.id}",
        headers=owner_h,
        json={"name": None},
    )
    assert noop.status_code == 400
    assert noop.json()["code"] == "NO_CHANGES_PROVIDED"

    # Owner edits name, category, description, and active flag
    patch_resp = client.patch(
        f"/api/v1/products/{prod.id}",
        headers=owner_h,
        json={
            "name": "Royal Garam Masala",
            "category_id": str(new_cat.id),
            "description": "Small-batch roasted whole spices",
            "is_active": False,
        },
    )
    assert patch_resp.status_code == 200
    updated = patch_resp.json()
    assert updated["name"] == "Royal Garam Masala"
    assert updated["category_id"] == str(new_cat.id)
    assert updated["category_name"] == "Signature Roasted"
    assert updated["description"] == "Small-batch roasted whole spices"
    assert updated["is_active"] is False

    # Audit log captured before/after including description
    audit = (
        db.query(AuditLog)
        .filter_by(action="UPDATE_PRODUCT", entity_id=prod.id)
        .order_by(AuditLog.created_at.desc())
        .first()
    )
    assert audit is not None
    assert audit.before["name"] == "Garam Masala"
    assert audit.after["name"] == "Royal Garam Masala"
    assert audit.after["description"] == "Small-batch roasted whole spices"
    assert audit.after["is_active"] is False

    # Public catalog hides deactivated product; owner include_inactive=true sees it
    assert not any(p["id"] == str(prod.id) for p in client.get("/api/v1/products").json())
    owner_all = client.get("/api/v1/products?include_inactive=true", headers=owner_h).json()
    assert any(p["id"] == str(prod.id) and p["is_active"] is False for p in owner_all)

    # Explicit null description clears description and reactivation restores visibility
    clear_desc = client.patch(
        f"/api/v1/products/{prod.id}",
        headers=owner_h,
        json={"description": None, "is_active": True},
    )
    assert clear_desc.status_code == 200
    assert clear_desc.json()["description"] is None
    assert clear_desc.json()["is_active"] is True

    # Owner can add a new variant to the product and set all three tier prices
    add_var = client.post(
        f"/api/v1/products/{prod.id}/variants",
        headers=owner_h,
        json={
            "sku": "GM-1KG",
            "pack_size_g": 1000,
            "image_url": "/images/products/product-03.jpg",
        },
    )
    assert add_var.status_code == 201
    new_var = add_var.json()
    assert new_var["sku"] == "GM-1KG"

    for tier, amount in (("MRP", "740.00"), ("DEALER", "590.00"), ("DISTRIBUTOR", "530.00")):
        put_price = client.put(
            f"/api/v1/products/variants/{new_var['id']}/prices/{tier}",
            headers=owner_h,
            json={"price": amount},
        )
        assert put_price.status_code == 200

    hist = client.get(
        f"/api/v1/products/variants/{new_var['id']}/prices/history",
        headers=owner_h,
    )
    assert hist.status_code == 200
    assert {item["price_list_name"]: item["price"] for item in hist.json()} == {
        "MRP": "740.00",
        "DEALER": "590.00",
        "DISTRIBUTOR": "530.00",
    }
