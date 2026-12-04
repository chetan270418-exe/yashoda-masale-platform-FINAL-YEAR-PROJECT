export type User = {
  id: string;
  email: string;
  full_name: string;
  role_name: string;
  is_active: boolean;
};

export type Variant = {
  id: string;
  product_id: string;
  sku: string;
  pack_size_g: number;
  image_url?: string | null;
  is_active: boolean;
  price?: string | number | null;
};

export type Product = {
  id: string;
  name: string;
  category_id: string;
  category_name?: string | null;
  description?: string | null;
  is_active: boolean;
  variants: Variant[];
};

export type OrderItem = {
  id: string;
  variant_id: string;
  quantity: string | number;
  unit_price_snapshot: string | number;
  line_total: string | number;
  price_list_code: string;
};

export type ShippingAddressInput = {
  recipient_name: string;
  phone: string;
  address_line1: string;
  address_line2?: string | null;
  city: string;
  state: string;
  postal_code: string;
};

export type UserAddress = ShippingAddressInput & {
  id: string;
  user_id: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
};

export type Order = {
  id: string;
  order_number: string;
  order_type?: string;
  status: string;
  total_amount: string | number;
  currency: string;
  recipient_name?: string | null;
  shipping_phone?: string | null;
  shipping_address_line1?: string | null;
  shipping_address_line2?: string | null;
  shipping_city?: string | null;
  shipping_state?: string | null;
  shipping_postal_code?: string | null;
  payment_method_preference?: "razorpay_online" | "pay_on_delivery" | string | null;
  created_at: string;
  items: OrderItem[];
};

export type TraceEvent = { event_type: string; event_at: string; public_text: string };
export type TraceabilityRecord = {
  product_name: string;
  batch_code: string;
  manufactured_on: string | null;
  expires_on: string;
  release_status: string;
  events: TraceEvent[];
};

export type Category = { id: string; name: string; description?: string | null };
export type PriceHistoryItem = {
  id: string;
  price_list_id: string;
  price_list_name: string;
  variant_id: string;
  price: string | number;
  valid_from: string;
};
export type Invoice = {
  id: string;
  order_id: string;
  invoice_number: string;
  total_amount: string | number;
  currency: string;
  payment_status: string;
  payment_method?: string | null;
  payment_reference?: string | null;
  razorpay_order_id?: string | null;
  razorpay_payment_id?: string | null;
  paid_at?: string | null;
  notes?: string | null;
  created_at: string;
};

export type RazorpayOrderSession = {
  order_id: string;
  invoice_id: string;
  razorpay_order_id: string;
  amount_paise: number;
  currency: string;
  key_id: string;
  mode: "razorpay_live" | "simulator";
  prefill_name?: string | null;
  prefill_email?: string | null;
  prefill_phone?: string | null;
};

export type RazorpaySimulateResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  razorpay_signature: string | null;
  channel: string;
  outcome: string;
  message: string;
};

export type CoaThresholdComparison = {
  parameter_id: string | null;
  code: string;
  name: string;
  unit: string;
  measured_value: string | null;
  min_value: string | null;
  max_value: string | null;
  is_placeholder: boolean;
  comparison_status:
    | "within_limit"
    | "out_of_range"
    | "placeholder_unconfirmed"
    | "missing_from_coa"
    | "unmapped"
    | string;
};

export type CoaAnalysis = {
  id: string;
  batch_id: string | null;
  supplier_id: string | null;
  original_filename: string;
  content_type: string;
  file_size_bytes: number;
  file_sha256: string;
  extracted_data: {
    product?: string | null;
    supplier?: string | null;
    batch_code?: string | null;
    test_date?: string | null;
    expiry_date?: string | null;
    lab_name?: string | null;
    lab_accreditation?: string | null;
    test_values?: Array<{ parameter_code: string; parameter_name: string; value: string; unit: string }>;
    contaminants?: Array<{ name: string; result: string; status: string }>;
    incomplete_document?: boolean;
    extraction_notes?: string;
  };
  threshold_comparison: CoaThresholdComparison[];
  ai_summary: string;
  overall_status: "review_required" | "approved" | "rejected" | string;
  safety_warning: string;
  uploaded_by: string;
  reviewed_by: string | null;
  review_remarks: string | null;
  reviewed_at: string | null;
  created_at: string;
};

export type BatchMaterialLot = {
  id: string;
  batch_id: string;
  material_lot_id: string;
  lot_code: string;
  raw_material_id: string;
  raw_material_name: string;
  unit: string;
  supplier_id: string;
  supplier_name: string;
  quantity_used: string | number;
  notes: string | null;
  created_at: string;
};

export type TraceabilityLineage = {
  target_type: "material_lot" | "production_batch" | "supplier" | "order";
  target_id: string;
  suppliers: Array<{ supplier_id: string; code: string; name: string; contact_email?: string | null; phone?: string | null }>;
  raw_materials: Array<{ raw_material_id: string; code: string; name: string; unit: string }>;
  material_lots: Array<{
    material_lot_id: string;
    lot_code: string;
    supplier_name?: string | null;
    raw_material_name?: string | null;
    quantity: string;
    received_on: string;
    expiry_date?: string | null;
  }>;
  batch_material_links: Array<{ batch_id: string; batch_code: string; material_lot_id: string; lot_code?: string | null; quantity_used: string }>;
  production_batches: Array<{ batch_id: string; batch_code: string; sku: string; product_name: string; status: string; manufactured_at?: string | null; expiry_date: string }>;
  quality_records: Array<{ batch_id: string; batch_code: string; checks_count: number; failed_checks: number; placeholder_checks: number; latest_decision?: string | null; remarks?: string | null }>;
  warehouse_balances: Array<{ warehouse_code: string; warehouse_name: string; batch_code: string; on_hand: string; reserved: string; available: string }>;
  orders: Array<{ order_id: string; order_number: string; status: string; customer_name: string; customer_role: string; quantity_allocated: string; batch_codes: string[] }>;
  distributors: Array<{ customer_id?: string | null; full_name: string; email?: string | null; role_name: string; order_count: number; order_numbers: string[]; batch_codes: string[]; total_units: string }>;
  dealers: Array<{ customer_id?: string | null; full_name: string; email?: string | null; role_name: string; order_count: number; order_numbers: string[]; batch_codes: string[]; total_units: string }>;
  consumers: Array<{ customer_id?: string | null; full_name: string; email?: string | null; role_name: string; order_count: number; order_numbers: string[]; batch_codes: string[]; total_units: string }>;
  impact_summary: Record<string, string | number>;
};

export type RecallNotificationDraft = {
  recipient_id: string;
  recipient_name: string;
  recipient_role: string;
  contact_email?: string | null;
  channel: string;
  subject: string;
  message_body: string;
  approval_status: "draft" | "approved" | "skipped" | string;
};

export type RecallInvestigation = {
  id: string;
  recall_code: string;
  title: string;
  trigger_type: string;
  trigger_id: string;
  reason: string;
  severity: string;
  status: string;
  trace_graph: Partial<TraceabilityLineage>;
  impact_summary: Record<string, string | number>;
  ai_report: string;
  notification_drafts: RecallNotificationDraft[];
  created_by: string;
  approved_by?: string | null;
  approved_at?: string | null;
  approval_notes?: string | null;
  created_at: string;
  updated_at: string;
};

export type RecallApprovalOutcome = {
  recall: RecallInvestigation;
  approved_notification_count: number;
  held_batch_codes: string[];
};
