import assert from "node:assert/strict";
import test from "node:test";
import { buildMaterialReceiptPayload } from "../lib/procurement-utils.mjs";

test("receipt payload preserves decimal strings for backend validation", () => {
  const payload = buildMaterialReceiptPayload({
    supplierId: "supplier-1",
    receivedOn: "2026-12-02",
    notes: "  Arrival checked  ",
    lines: [{
      rawMaterialId: "material-1",
      lotCode: " LOT-12 ",
      quantity: "250.125",
      unitCost: "180.50",
      expiryDate: "2027-12-02",
    }],
  });

  assert.deepEqual(payload, {
    supplier_id: "supplier-1",
    received_on: "2026-12-02",
    notes: "Arrival checked",
    lines: [{
      raw_material_id: "material-1",
      lot_code: "LOT-12",
      quantity: "250.125",
      unit_cost: "180.50",
      expiry_date: "2027-12-02",
    }],
  });
  assert.equal(typeof payload.lines[0].quantity, "string");
  assert.equal(typeof payload.lines[0].unit_cost, "string");
});

test("receipt payload represents blank optional details as null", () => {
  const payload = buildMaterialReceiptPayload({
    supplierId: "supplier-1",
    receivedOn: "2026-12-02",
    notes: "  ",
    lines: [{
      rawMaterialId: "material-1",
      lotCode: "",
      quantity: "1.000",
      unitCost: "0.00",
      expiryDate: "",
    }],
  });

  assert.equal(payload.notes, null);
  assert.equal(payload.lines[0].lot_code, null);
  assert.equal(payload.lines[0].expiry_date, null);
});
