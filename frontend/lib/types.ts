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

export type Order = {
  id: string;
  order_number: string;
  order_type?: string;
  status: string;
  total_amount: string | number;
  currency: string;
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
  created_at: string;
};
