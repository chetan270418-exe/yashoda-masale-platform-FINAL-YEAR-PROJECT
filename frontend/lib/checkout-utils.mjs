/**
 * Client-side helpers for Indian shipping address validation and Razorpay display formatting.
 * Backend Pydantic validation remains authoritative.
 */

export function normalizeIndianPhone(raw) {
  const digits = String(raw || "").replace(/\D+/g, "");
  let trimmed = digits;
  if (trimmed.length === 12 && trimmed.startsWith("91")) {
    trimmed = trimmed.slice(2);
  } else if (trimmed.length === 11 && trimmed.startsWith("0")) {
    trimmed = trimmed.slice(1);
  }
  return /^[6-9]\d{9}$/.test(trimmed) ? trimmed : "";
}

export function normalizeIndianPin(raw) {
  const cleaned = String(raw || "").replace(/\s+/g, "");
  return /^[1-9]\d{5}$/.test(cleaned) ? cleaned : "";
}

export function validateShippingAddress(input) {
  const errors = {};
  const recipient_name = String(input?.recipient_name || "").trim();
  const phone = normalizeIndianPhone(input?.phone || "");
  const address_line1 = String(input?.address_line1 || "").trim();
  const address_line2 = String(input?.address_line2 || "").trim();
  const city = String(input?.city || "").trim();
  const state = String(input?.state || "").trim();
  const postal_code = normalizeIndianPin(input?.postal_code || "");

  if (recipient_name.length < 2) errors.recipient_name = "Enter the recipient's full name.";
  if (!phone) errors.phone = "Enter a valid 10-digit Indian mobile number.";
  if (address_line1.length < 4) errors.address_line1 = "Enter a complete street or house address.";
  if (city.length < 2) errors.city = "Enter a valid city or town.";
  if (state.length < 2) errors.state = "Enter a valid state.";
  if (!postal_code) errors.postal_code = "Enter a valid 6-digit PIN code.";

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, normalized: null };
  }

  return {
    valid: true,
    errors: {},
    normalized: {
      recipient_name,
      phone,
      address_line1,
      address_line2: address_line2 || null,
      city,
      state,
      postal_code,
    },
  };
}

export function formatPaiseToInr(paise) {
  const n = Number(paise);
  if (!Number.isFinite(n) || n < 0) return "₹0.00";
  return `₹${(n / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatShippingSummary(order) {
  if (!order) return "";
  const parts = [
    order.recipient_name,
    order.shipping_address_line1,
    [order.shipping_city, order.shipping_state].filter(Boolean).join(", "),
    order.shipping_postal_code,
  ].filter(Boolean);
  return parts.join(" · ");
}

export function formatPaymentMethodLabel(method) {
  if (!method) return "Not selected";
  const map = {
    pay_on_delivery: "Pay on Delivery (Cash or UPI/QR at Door)",
    razorpay_online: "Razorpay Online (Card / UPI / Netbanking)",
    razorpay_card: "Razorpay · Card",
    razorpay_upi: "Razorpay · UPI",
    razorpay_netbanking: "Razorpay · Netbanking",
    razorpay_razorpay: "Razorpay Checkout",
  };
  return map[method] || method.replaceAll("_", " ");
}
