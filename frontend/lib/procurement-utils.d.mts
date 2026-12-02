export type ReceiptDraftLine = {
  rawMaterialId: string;
  lotCode: string;
  quantity: string;
  unitCost: string;
  expiryDate: string;
};

export type MaterialReceiptDraft = {
  supplierId: string;
  receivedOn: string;
  notes: string;
  lines: ReceiptDraftLine[];
};

export function buildMaterialReceiptPayload(draft: MaterialReceiptDraft): {
  supplier_id: string;
  received_on: string;
  notes: string | null;
  lines: Array<{
    raw_material_id: string;
    lot_code: string | null;
    quantity: string;
    unit_cost: string;
    expiry_date: string | null;
  }>;
};
