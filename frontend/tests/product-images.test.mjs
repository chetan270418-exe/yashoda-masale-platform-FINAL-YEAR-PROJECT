import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PRODUCT_IMAGE_POOL, productFallbackImage } from "../lib/product-images.mjs";
import {
  CREAM_SPICE_BLUR,
  DARK_SPICE_BLUR,
  WARM_SPICE_BLUR,
  imageBlurProps,
} from "../lib/image-blur.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "..", "public");

test("PRODUCT_IMAGE_POOL files all exist on disk and are non-empty", () => {
  assert.equal(PRODUCT_IMAGE_POOL.length, 12);
  for (const relPath of PRODUCT_IMAGE_POOL) {
    const absPath = path.join(PUBLIC_DIR, relPath.replace(/^\//, ""));
    assert.ok(fs.existsSync(absPath), `Missing image asset: ${absPath}`);
    assert.ok(fs.statSync(absPath).size > 10_000, `Unexpectedly tiny image: ${absPath}`);
  }
});

test("productFallbackImage is deterministic and safe for empty input", () => {
  const first = productFallbackImage("prd-123");
  assert.equal(productFallbackImage("prd-123"), first);
  assert.ok(PRODUCT_IMAGE_POOL.includes(first));
  assert.ok(PRODUCT_IMAGE_POOL.includes(productFallbackImage("")));
});

test("journey, category and shop hero image assets exist on disk", () => {
  const required = [
    "/images/shop/shop-hero.jpg",
    "/images/categories/category-blended.jpg",
    "/images/categories/category-masala-blends.jpg",
    "/images/categories/category-powders.jpg",
    "/images/categories/category-pure.jpg",
    "/images/categories/category-seasonings.jpg",
    "/images/categories/category-whole.jpg",
    "/images/journey/journey-11-home-kitchen.jpg",
    "/images/journey/journey-12-warm-table.jpg",
  ];
  for (const relPath of required) {
    const absPath = path.join(PUBLIC_DIR, relPath.replace(/^\//, ""));
    assert.ok(fs.existsSync(absPath), `Missing asset: ${absPath}`);
    assert.ok(fs.statSync(absPath).size > 10_000, `Unexpectedly tiny asset: ${absPath}`);
  }
});

test("imageBlurProps returns valid base64 SVG blur placeholders", () => {
  for (const tone of ["dark", "warm", "cream"]) {
    const props = imageBlurProps(tone);
    assert.equal(props.placeholder, "blur");
    assert.ok(props.blurDataURL.startsWith("data:image/svg+xml;base64,"));
    const decoded = Buffer.from(
      props.blurDataURL.replace("data:image/svg+xml;base64,", ""),
      "base64",
    ).toString("utf8");
    assert.ok(decoded.startsWith("<svg") && decoded.endsWith("</svg>"));
  }
  assert.equal(imageBlurProps("dark").blurDataURL, DARK_SPICE_BLUR);
  assert.equal(imageBlurProps("warm").blurDataURL, WARM_SPICE_BLUR);
  assert.equal(imageBlurProps("cream").blurDataURL, CREAM_SPICE_BLUR);
});
