import type { Category, Order, Product, TraceabilityRecord, User } from "@/lib/types";
import { formatMoney, multiplyMoney, sumMoney } from "@/lib/money.mjs";

export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api/v1").replace(/\/$/, "");
const TOKEN_KEY = "yashoda.access-token";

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
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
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
    const payload = await response.json().catch(() => null) as { detail?: unknown } | null;
    const detail = typeof payload?.detail === "string" ? payload.detail : `Request failed (${response.status}).`;
    throw new Error(detail);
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

export async function createOrder(items: Array<{ variant_id: string; quantity: string }>, orderType = "sales"): Promise<Order> {
  return apiRequest<Order>("/orders", {
    method: "POST",
    headers: { "Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify({ items, order_type: orderType }),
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
