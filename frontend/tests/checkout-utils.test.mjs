import test from "node:test";
import assert from "node:assert/strict";
import {
  formatPaiseToInr,
  formatPaymentMethodLabel,
  formatShippingSummary,
  normalizeIndianPhone,
  normalizeIndianPin,
  validateShippingAddress,
} from "../lib/checkout-utils.mjs";

test("normalizeIndianPhone accepts 10-digit and +91 numbers and rejects invalid values", () => {
  assert.equal(normalizeIndianPhone("+91 98765-43210"), "9876543210");
  assert.equal(normalizeIndianPhone("09876543210"), "9876543210");
  assert.equal(normalizeIndianPhone("1234567890"), "");
  assert.equal(normalizeIndianPhone("98765"), "");
});

test("normalizeIndianPin validates 6-digit PIN codes", () => {
  assert.equal(normalizeIndianPin("415 002"), "415002");
  assert.equal(normalizeIndianPin("015002"), "");
  assert.equal(normalizeIndianPin("4150"), "");
});

test("validateShippingAddress normalizes valid addresses and collects field errors", () => {
  const ok = validateShippingAddress({
    recipient_name: "  Asha Deshmukh ",
    phone: "+91 98220 11223",
    address_line1: "22 Powai Naka",
    address_line2: "  ",
    city: "Satara",
    state: "Maharashtra",
    postal_code: "415001",
  });
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.normalized, {
    recipient_name: "Asha Deshmukh",
    phone: "9822011223",
    address_line1: "22 Powai Naka",
    address_line2: null,
    city: "Satara",
    state: "Maharashtra",
    postal_code: "415001",
  });

  const bad = validateShippingAddress({
    recipient_name: "A",
    phone: "123",
    address_line1: "No",
    city: "",
    state: "MH",
    postal_code: "000000",
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.recipient_name);
  assert.ok(bad.errors.phone);
  assert.ok(bad.errors.address_line1);
  assert.ok(bad.errors.city);
  assert.ok(bad.errors.postal_code);
});

test("formatPaiseToInr and formatShippingSummary format checkout details cleanly", () => {
  assert.equal(formatPaiseToInr(43665), "₹436.65");
  assert.equal(
    formatShippingSummary({
      recipient_name: "Asha",
      shipping_address_line1: "22 Powai Naka",
      shipping_city: "Satara",
      shipping_state: "Maharashtra",
      shipping_postal_code: "415001",
    }),
    "Asha · 22 Powai Naka · Satara, Maharashtra · 415001",
  );
  assert.equal(formatPaymentMethodLabel("pay_on_delivery"), "Pay on Delivery (Cash or UPI/QR at Door)");
});
