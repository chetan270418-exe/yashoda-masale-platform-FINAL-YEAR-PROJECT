export function buildMaterialReceiptPayload(draft) {
  return {
    supplier_id: draft.supplierId,
    received_on: draft.receivedOn,
    notes: draft.notes.trim() || null,
    lines: draft.lines.map(line => ({
      raw_material_id: line.rawMaterialId,
      lot_code: line.lotCode.trim() || null,
      quantity: line.quantity,
      unit_cost: line.unitCost,
      expiry_date: line.expiryDate || null,
    })),
  };
}
