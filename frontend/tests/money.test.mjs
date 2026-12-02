import assert from "node:assert/strict";
import test from "node:test";
import { formatMoney, multiplyMoney, sumMoney } from "../lib/money.mjs";

test("formatMoney groups INR amounts and preserves two decimal places", () => {
  assert.equal(formatMoney("123456.78"), "₹1,23,456.78");
  assert.equal(formatMoney("9"), "₹9.00");
});

test("formatMoney marks missing prices for checkout resolution", () => {
  assert.equal(formatMoney(null), "Price set at checkout");
  assert.equal(formatMoney(undefined), "Price set at checkout");
});

test("multiplyMoney uses decimal arithmetic and rounds half up to paise", () => {
  assert.equal(multiplyMoney("19.99", "1.5"), "29.99");
  assert.equal(multiplyMoney("0.10", "0.3"), "0.03");
});

test("sumMoney does not accumulate binary floating-point error", () => {
  assert.equal(sumMoney(["0.10", "0.20", "1.01"]), "1.31");
});

test("money helpers return null for malformed decimal input", () => {
  assert.equal(multiplyMoney("not-a-price", "1"), null);
  assert.equal(sumMoney(["1.00", "unknown"]), null);
});
