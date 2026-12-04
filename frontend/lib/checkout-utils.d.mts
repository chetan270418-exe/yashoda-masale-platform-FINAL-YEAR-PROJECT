export type ShippingAddressPayload = {
  recipient_name: string;
  phone: string;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state: string;
  postal_code: string;
};

export function normalizeIndianPhone(raw: string): string;
export function normalizeIndianPin(raw: string): string;
export function validateShippingAddress(input: Partial<Record<keyof ShippingAddressPayload, string | null>>): {
  valid: boolean;
  errors: Record<string, string>;
  normalized: ShippingAddressPayload | null;
};
export function formatPaiseToInr(paise: number): string;
export function formatShippingSummary(order: {
  recipient_name?: string | null;
  shipping_address_line1?: string | null;
  shipping_city?: string | null;
  shipping_state?: string | null;
  shipping_postal_code?: string | null;
} | null | undefined): string;
export function formatPaymentMethodLabel(method: string | null | undefined): string;
