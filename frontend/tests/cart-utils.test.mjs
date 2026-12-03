import assert from "node:assert/strict";
import test from "node:test";
import { addCartLine, addCartLines, setCartLineQuantity, sumCartQuantity } from "../lib/cart-utils.mjs";

test("addCartLine adds a pack and keeps the API's three-decimal quantity precision", () => {
  assert.deepEqual(addCartLine([], "variant-a", 1.23456), [
    { variantId: "variant-a", quantity: 1.235 },
  ]);
});

test("addCartLine merges repeated quantities without floating-point drift", () => {
  const lines = addCartLine(
    addCartLine([{ variantId: "variant-a", quantity: 0.1 }], "variant-a", 0.2),
    "variant-a",
    0.003,
  );
  assert.deepEqual(lines, [{ variantId: "variant-a", quantity: 0.303 }]);
});

test("addCartLine ignores missing variants and invalid quantities", () => {
  const lines = [{ variantId: "variant-a", quantity: 2 }];
  assert.equal(addCartLine(lines, "variant-b", 0), lines);
  assert.equal(addCartLine(lines, "", 1), lines);
  assert.equal(addCartLine(lines, "variant-b", Number.NaN), lines);
});

test("setCartLineQuantity updates a line at three-decimal precision", () => {
  assert.deepEqual(setCartLineQuantity(
    [{ variantId: "variant-a", quantity: 1 }],
    "variant-a",
    2.4567,
  ), [{ variantId: "variant-a", quantity: 2.457 }]);
});

test("setCartLineQuantity removes a line when its quantity is zero or invalid", () => {
  const lines = [
    { variantId: "variant-a", quantity: 1 },
    { variantId: "variant-b", quantity: 2 },
  ];
  assert.deepEqual(setCartLineQuantity(lines, "variant-a", 0), [lines[1]]);
  assert.deepEqual(setCartLineQuantity(lines, "variant-b", Number.NaN), [lines[0]]);
});

test("sumCartQuantity adds fractional pack quantities without IEEE-754 drift", () => {
  assert.equal(
    sumCartQuantity([
      { variantId: "variant-a", quantity: 0.1 },
      { variantId: "variant-b", quantity: 0.2 },
    ]),
    0.3,
  );
  assert.equal(sumCartQuantity([]), 0);
});

test("addCartLines merges multi-line repeat orders atomically and ignores invalid entries", () => {
  const initial = [{ variantId: "variant-a", quantity: 1.5 }];
  assert.equal(addCartLines(initial, []), initial);
  const updated = addCartLines(initial, [
    { variantId: "variant-a", quantity: 2.25 },
    { variantId: "variant-b", quantity: 56 },
    { variantId: "variant-b", quantity: 1.25 },
    { variantId: "", quantity: 4 },
    { variantId: "variant-c", quantity: 0 },
  ]);
  assert.deepEqual(updated, [
    { variantId: "variant-a", quantity: 3.75 },
    { variantId: "variant-b", quantity: 57.25 },
  ]);
});
