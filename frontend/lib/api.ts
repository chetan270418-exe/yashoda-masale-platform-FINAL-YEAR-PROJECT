import type {
  Category,
  Invoice,
  Order,
  Product,
  RazorpayOrderSession,
  RazorpaySimulateResponse,
  ShippingAddressInput,
  TraceabilityRecord,
  User,
  UserAddress,
} from "@/lib/types";
import { formatMoney, multiplyMoney, sumMoney } from "@/lib/money.mjs";
import { apiErrorMessage, isJwtExpired } from "@/lib/api-errors.mjs";

export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api/v1").replace(/\/$/, "");
const TOKEN_KEY = "yashoda.access-token";

/** Fired when the API rejects the stored token, so the app can sign the user out. */
export const UNAUTHORIZED_EVENT = "yashoda:unauthorized";

type ApiErrorPayload = { message?: string; detail?: unknown; code?: string } | null;

export { apiErrorMessage };

export function readToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(TOKEN_KEY);
}

export function writeToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) window.sessionStorage.setItem(TOKEN_KEY, token);
  else window.sessionStorage.removeItem(TOKEN_KEY);
}

export async function apiRequest<T>(path: string, init: RequestInit = {}, token = readToken()): Promise<T> {
  let effectiveToken = token;
  if (effectiveToken && typeof window !== "undefined" && isJwtExpired(effectiveToken)) {
    writeToken(null);
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    effectiveToken = null;
  }
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (effectiveToken) headers.set("Authorization", `Bearer ${effectiveToken}`);
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path.startsWith("/") ? path : `/${path}`}`, {
      ...init,
      headers,
      cache: "no-store",
    });
  } catch {
    throw new Error("The SpiceChain API could not be reached. Start the backend and try again.");
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as ApiErrorPayload;
    // An expired or revoked token must not leave the page looking signed in.
    if (response.status === 401 && effectiveToken && typeof window !== "undefined") {
      writeToken(null);
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    throw new Error(apiErrorMessage(payload, response.status));
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function getProducts(): Promise<Product[]> {
  return apiRequest<Product[]>("/products");
}

export async function getCategories(): Promise<Category[]> {
  return apiRequest<Category[]>("/categories");
}

export async function getProduct(id: string): Promise<Product> {
  return apiRequest<Product>(`/products/${encodeURIComponent(id)}`);
}

export async function getTraceability(token: string): Promise<TraceabilityRecord> {
  return apiRequest<TraceabilityRecord>(`/traceability/${encodeURIComponent(token)}`, {}, null);
}

export async function getMe(): Promise<User> {
  return apiRequest<User>("/auth/me");
}

export async function createOrder(
  items: Array<{ variant_id: string; quantity: string }>,
  orderType = "sales",
  options?: {
    shippingAddress?: ShippingAddressInput;
    saveAddress?: boolean;
    paymentOption?: "razorpay_online" | "pay_on_delivery";
  },
): Promise<Order> {
  return apiRequest<Order>("/orders", {
    method: "POST",
    headers: { "Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify({
      items,
      order_type: orderType,
      ...(options?.shippingAddress ? { shipping_address: options.shippingAddress } : {}),
      ...(options?.saveAddress !== undefined ? { save_address: options.saveAddress } : {}),
      ...(options?.paymentOption ? { payment_option: options.paymentOption } : {}),
    }),
  });
}

export async function getSavedShippingAddress(): Promise<UserAddress | null> {
  return apiRequest<UserAddress | null>("/orders/shipping-address");
}

export async function saveShippingAddress(address: ShippingAddressInput): Promise<UserAddress> {
  return apiRequest<UserAddress>("/orders/shipping-address", {
    method: "PUT",
    body: JSON.stringify(address),
  });
}

export async function createRazorpayOrder(orderId: string): Promise<RazorpayOrderSession> {
  return apiRequest<RazorpayOrderSession>(`/orders/${encodeURIComponent(orderId)}/payments/razorpay/create-order`, {
    method: "POST",
  });
}

export async function simulateRazorpayPayment(
  orderId: string,
  channel: "card" | "upi" | "netbanking",
  outcome: "success" | "failure",
): Promise<RazorpaySimulateResponse> {
  return apiRequest<RazorpaySimulateResponse>(`/orders/${encodeURIComponent(orderId)}/payments/razorpay/simulate`, {
    method: "POST",
    body: JSON.stringify({ channel, outcome }),
  });
}

export async function verifyRazorpayPayment(
  orderId: string,
  payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
    channel: "card" | "upi" | "netbanking" | "razorpay";
  },
): Promise<Invoice> {
  return apiRequest<Invoice>(`/orders/${encodeURIComponent(orderId)}/payments/razorpay/verify`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export const formatINR = formatMoney;
export { multiplyMoney, sumMoney };

export function prettyDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(date);
}
