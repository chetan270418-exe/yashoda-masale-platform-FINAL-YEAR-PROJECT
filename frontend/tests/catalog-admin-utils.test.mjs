import assert from "node:assert/strict";
import test from "node:test";
import {
  buildProductCreatePayload,
  buildProductUpdatePayload,
  buildVariantCreatePayload,
  buildVariantUpdatePayload,
  filterCatalogProducts,
  formatProductOptionLabel,
  summarizeLatestTierPrices,
  validatePositiveMoney,
  validateVariantImageUrl,
} from "../lib/catalog-admin-utils.mjs";

test("validatePositiveMoney accepts B12 positive decimals with up to 2 decimal places", () => {
  assert.deepEqual(validatePositiveMoney(" 89.50 "), { ok: true, value: "89.50" });
  assert.deepEqual(validatePositiveMoney("120"), { ok: true, value: "120" });
  assert.equal(validatePositiveMoney("0").ok, false);
  assert.equal(validatePositiveMoney("0.00").ok, false);
  assert.equal(validatePositiveMoney("-15.00").ok, false);
  assert.equal(validatePositiveMoney("12.345").ok, false);
});

test("validateVariantImageUrl matches backend safe URL rules", () => {
  assert.deepEqual(validateVariantImageUrl("   "), { ok: true, value: null });
  assert.deepEqual(validateVariantImageUrl("/images/products/product-01.jpg"), {
    ok: true,
    value: "/images/products/product-01.jpg",
  });
  assert.deepEqual(validateVariantImageUrl("https://cdn.example.com/pack.webp"), {
    ok: true,
    value: "https://cdn.example.com/pack.webp",
  });
  assert.equal(validateVariantImageUrl("javascript:alert(1)").ok, false);
  assert.equal(validateVariantImageUrl("//evil.com/x.jpg").ok, false);
  assert.equal(validateVariantImageUrl("products/pic.jpg").ok, false);
});

test("buildProductUpdatePayload emits only changed fields and null for no-op", () => {
  const initial = {
    name: "Garam Masala",
    category_id: "cat-1",
    description: "Warm spice blend",
    is_active: true,
  };

  assert.equal(
    buildProductUpdatePayload(initial, {
      name: "  Garam Masala ",
      categoryId: "cat-1",
      description: "Warm spice blend",
      isActive: true,
    }),
    null,
  );

  assert.deepEqual(
    buildProductUpdatePayload(initial, {
      name: "Royal Garam Masala",
      categoryId: "cat-2",
      description: "   ",
      isActive: false,
    }),
    {
      name: "Royal Garam Masala",
      category_id: "cat-2",
      description: null,
      is_active: false,
    },
  );
});

test("buildVariantUpdatePayload emits only changed fields and supports clearing image_url", () => {
  const initial = {
    pack_size_g: 100,
    image_url: "/images/products/product-01.jpg",
    is_active: true,
  };

  assert.equal(
    buildVariantUpdatePayload(initial, {
      packSizeG: "100",
      imageUrl: "/images/products/product-01.jpg",
      isActive: true,
    }),
    null,
  );

  assert.deepEqual(
    buildVariantUpdatePayload(initial, {
      packSizeG: "250",
      imageUrl: "",
      isActive: false,
    }),
    {
      pack_size_g: 250,
      image_url: null,
      is_active: false,
    },
  );
});

test("buildProductCreatePayload and buildVariantCreatePayload normalize inputs", () => {
  assert.deepEqual(
    buildVariantCreatePayload({
      sku: " GM-500G ",
      packSizeG: "500",
      imageUrl: " /images/products/product-02.jpg ",
      isActive: true,
    }),
    {
      sku: "GM-500G",
      pack_size_g: 500,
      image_url: "/images/products/product-02.jpg",
      is_active: true,
    },
  );

  assert.deepEqual(
    buildProductCreatePayload({
      name: " Kasuri Methi ",
      categoryId: "cat-9",
      description: "",
      isActive: true,
      initialVariant: {
        sku: "KM-50G",
        packSizeG: "50",
        imageUrl: "",
        isActive: true,
      },
    }),
    {
      name: "Kasuri Methi",
      category_id: "cat-9",
      description: null,
      is_active: true,
      variants: [
        {
          sku: "KM-50G",
          pack_size_g: 50,
          image_url: null,
          is_active: true,
        },
      ],
    },
  );
});

test("summarizeLatestTierPrices resolves newest entry per tier", () => {
  const summary = summarizeLatestTierPrices([
    {
      id: "2",
      price_list_id: "pl-mrp",
      price_list_name: "MRP",
      variant_id: "v1",
      price: "85.00",
      valid_from: "2026-01-01T00:00:00Z",
    },
    {
      id: "3",
      price_list_id: "pl-mrp",
      price_list_name: "MRP",
      variant_id: "v1",
      price: "95.00",
      valid_from: "2026-02-01T00:00:00Z",
    },
    {
      id: "4",
      price_list_id: "pl-dealer",
      price_list_name: "DEALER",
      variant_id: "v1",
      price: "72.50",
      valid_from: "2026-02-01T00:00:00Z",
    },
  ]);

  assert.deepEqual(summary, {
    MRP: "95.00",
    DEALER: "72.50",
    DISTRIBUTOR: null,
  });
});

test("filterCatalogProducts and formatProductOptionLabel handle duplicate names cleanly", () => {
  const catalog = [
    {
      id: "p1",
      name: "Bay Leaf Classic",
      category_id: "c1",
      category_name: "Whole Spices",
      description: "Sun-dried leaves",
      is_active: true,
      variants: [{ id: "v1", product_id: "p1", sku: "BLC-50G", pack_size_g: 50, is_active: true }],
    },
    {
      id: "p2",
      name: "Bay Leaf Classic",
      category_id: "c2",
      category_name: "Bulk Spices",
      description: "Foodservice pack",
      is_active: false,
      variants: [{ id: "v2", product_id: "p2", sku: "BLC-500G", pack_size_g: 500, is_active: false }],
    },
  ];

  assert.equal(filterCatalogProducts(catalog, { query: "BLC-500G" }).length, 1);
  assert.equal(filterCatalogProducts(catalog, { status: "active" }).length, 1);
  assert.equal(filterCatalogProducts(catalog, { categoryId: "c1" }).length, 1);
  assert.equal(
    formatProductOptionLabel(catalog[1]),
    "Bay Leaf Classic [Inactive] · Bulk Spices (BLC-500G)",
  );
});
