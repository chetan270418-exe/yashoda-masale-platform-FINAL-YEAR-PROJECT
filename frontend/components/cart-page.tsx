"use client";

import Link from "next/link";
import { ArrowRight, Banknote, CheckCircle2, CreditCard, Lock, MapPin, ShieldCheck, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  apiRequest,
  createOrder,
  createRazorpayOrder,
  formatINR,
  getSavedShippingAddress,
  multiplyMoney,
  simulateRazorpayPayment,
  sumMoney,
  verifyRazorpayPayment,
} from "@/lib/api";
import {
  formatPaiseToInr,
  formatPaymentMethodLabel,
  formatShippingSummary,
  validateShippingAddress,
} from "@/lib/checkout-utils.mjs";
import type { Invoice, Order, Product, RazorpayOrderSession, Variant } from "@/lib/types";
import { useAuth, useCart } from "@/components/providers";
import { ErrorState, LoadingState } from "@/components/api-feedback";

type CatalogVariant = Variant & { productName: string };

type RazorpayInstance = {
  open: () => void;
};

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (typeof window.Razorpay === "function") return Promise.resolve(true);
  return new Promise(resolve => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay-checkout="true"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(typeof window.Razorpay === "function"), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.dataset.razorpayCheckout = "true";
    script.onload = () => resolve(typeof window.Razorpay === "function");
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

export function CartPage() {
  const { lines, count, setQuantity, clear } = useCart();
  const { user } = useAuth();
  const [catalog, setCatalog] = useState<CatalogVariant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [placing, setPlacing] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [paidInvoice, setPaidInvoice] = useState<Invoice | null>(null);
  const [checkoutError, setCheckoutError] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  // Delivery address & payment option state (Phase 2)
  const [recipientName, setRecipientName] = useState("");
  const [phone, setPhone] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [addressLine2, setAddressLine2] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("Maharashtra");
  const [postalCode, setPostalCode] = useState("");
  const [saveAddress, setSaveAddress] = useState(true);
  const [savedAddressLoaded, setSavedAddressLoaded] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [paymentOption, setPaymentOption] = useState<"razorpay_online" | "pay_on_delivery">("razorpay_online");

  // Razorpay Hosted Checkout / Offline Simulator modal state
  const [rzpSession, setRzpSession] = useState<RazorpayOrderSession | null>(null);
  const [simChannel, setSimChannel] = useState<"card" | "upi" | "netbanking">("upi");
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentFeedback, setPaymentFeedback] = useState("");

  useEffect(() => {
    let alive = true;
    setError("");
    apiRequest<Product[]>("/products")
      .then(products => {
        if (!alive) return;
        setCatalog(products.flatMap(product => product.variants.filter(variant => variant.is_active).map(variant => ({ ...variant, productName: product.name }))));
      })
      .catch(reason => { if (alive) setError(reason instanceof Error ? reason.message : "The catalogue is unavailable."); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [user?.role_name]);

  useEffect(() => {
    if (!user) {
      setSavedAddressLoaded(false);
      return;
    }
    let alive = true;
    getSavedShippingAddress()
      .then(saved => {
        if (!alive) return;
        if (saved) {
          setRecipientName(prev => prev || saved.recipient_name);
          setPhone(prev => prev || saved.phone);
          setAddressLine1(prev => prev || saved.address_line1);
          setAddressLine2(prev => prev || saved.address_line2 || "");
          setCity(prev => prev || saved.city);
          setStateName(prev => prev || saved.state);
          setPostalCode(prev => prev || saved.postal_code);
          setSavedAddressLoaded(true);
        } else {
          setRecipientName(prev => prev || user.full_name);
        }
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [user]);

  const byId = useMemo(() => new Map(catalog.map(variant => [variant.id, variant])), [catalog]);
  const lineTotals = lines.map(line => {
    const price = byId.get(line.variantId)?.price;
    return price === null || price === undefined ? null : multiplyMoney(price, line.quantity);
  });
  const subtotal = lineTotals.some(value => value === null)
    ? null
    : sumMoney(lineTotals.filter((value): value is string => value !== null));
  const hasMissingVariant = lines.some(line => !byId.has(line.variantId));

  async function launchRazorpayForOrder(targetOrder: Order) {
    setPaymentBusy(true);
    setPaymentFeedback("");
    try {
      const session = await createRazorpayOrder(targetOrder.id);
      if (session.mode === "razorpay_live") {
        const loaded = await loadRazorpayCheckoutScript();
        if (!loaded || typeof window.Razorpay !== "function") {
          setPaymentFeedback("Unable to load Razorpay Checkout script. Check network connectivity and retry.");
          return;
        }
        const rzp = new window.Razorpay({
          key: session.key_id,
          amount: session.amount_paise,
          currency: session.currency,
          name: "Yashoda Masale",
          description: `Order ${targetOrder.order_number}`,
          order_id: session.razorpay_order_id,
          prefill: {
            name: session.prefill_name || undefined,
            email: session.prefill_email || undefined,
            contact: session.prefill_phone || undefined,
          },
          theme: { color: "#7a2e1d" },
          handler: async (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
            try {
              const verified = await verifyRazorpayPayment(targetOrder.id, {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                channel: "razorpay",
              });
              setPaidInvoice(verified);
              setRzpSession(null);
            } catch (verifyErr) {
              setPaymentFeedback(verifyErr instanceof Error ? verifyErr.message : "Payment verification failed.");
            }
          },
        });
        rzp.open();
      } else {
        setRzpSession(session);
      }
    } catch (reason) {
      setPaymentFeedback(reason instanceof Error ? reason.message : "Unable to start Razorpay checkout.");
    } finally {
      setPaymentBusy(false);
    }
  }

  async function runSimulatorOutcome(outcome: "success" | "failure") {
    if (!order || !rzpSession) return;
    setPaymentBusy(true);
    setPaymentFeedback("");
    try {
      const sim = await simulateRazorpayPayment(order.id, simChannel, outcome);
      if (sim.outcome !== "success" || !sim.razorpay_payment_id || !sim.razorpay_signature) {
        setPaymentFeedback(sim.message || "Simulated payment failed. Try another option or retry.");
        return;
      }
      const verified = await verifyRazorpayPayment(order.id, {
        razorpay_order_id: sim.razorpay_order_id,
        razorpay_payment_id: sim.razorpay_payment_id,
        razorpay_signature: sim.razorpay_signature,
        channel: simChannel,
      });
      setPaidInvoice(verified);
      setRzpSession(null);
    } catch (reason) {
      setPaymentFeedback(reason instanceof Error ? reason.message : "Payment verification failed.");
    } finally {
      setPaymentBusy(false);
    }
  }

  async function checkout(event?: React.FormEvent) {
    event?.preventDefault();
    setCheckoutError("");
    setPaymentFeedback("");

    const validation = validateShippingAddress({
      recipient_name: recipientName,
      phone,
      address_line1: addressLine1,
      address_line2: addressLine2,
      city,
      state: stateName,
      postal_code: postalCode,
    });
    if (!validation.valid || !validation.normalized) {
      setFieldErrors(validation.errors);
      setCheckoutError("Review the highlighted delivery address details before continuing.");
      return;
    }

    setFieldErrors({});
    setPlacing(true);
    try {
      const orderType = user && ["dealer", "distributor"].includes(user.role_name.toLowerCase()) ? "wholesale" : "sales";
      const created = await createOrder(
        lines.map(line => ({ variant_id: line.variantId, quantity: line.quantity.toFixed(3) })),
        orderType,
        {
          shippingAddress: validation.normalized,
          saveAddress,
          paymentOption,
        },
      );
      setOrder(created);
      clear();
      if (paymentOption === "razorpay_online") {
        await launchRazorpayForOrder(created);
      }
    } catch (reason) {
      setCheckoutError(reason instanceof Error ? reason.message : "The order could not be placed.");
    } finally {
      setPlacing(false);
    }
  }

  if (order) {
    const isOnline = order.payment_method_preference === "razorpay_online";
    const isPaid = paidInvoice?.payment_status === "paid";
    return (
      <>
        <div className="order-confirmation">
          <CheckCircle2 size={38}/>
          <span className="eyebrow">{isPaid ? "Order & payment confirmed" : isOnline ? "Order created · awaiting online payment" : "Order placed"}</span>
          <h1>{isPaid ? "Payment received. Thank you!" : "Thank you for your order."}</h1>
          <p>
            Order <strong>{order.order_number}</strong> was created for <strong>{formatINR(order.total_amount)}</strong>.{" "}
            {isPaid
              ? `Paid via ${formatPaymentMethodLabel(paidInvoice?.payment_method)} (${paidInvoice?.razorpay_payment_id || paidInvoice?.payment_reference}).`
              : isOnline
                ? "Complete your Razorpay payment below to mark your invoice paid."
                : "Your invoice is set to Pay on Delivery (Cash or UPI/QR at door)."}
          </p>
          {formatShippingSummary(order) && (
            <div className="confirmation-address">
              <MapPin size={15}/>
              <span>Deliver to: <strong>{formatShippingSummary(order)}</strong> · Mobile {order.shipping_phone}</span>
            </div>
          )}
          {paymentFeedback && <div className="form-error" role="alert">{paymentFeedback}</div>}
          <div className="link-row">
            {isOnline && !isPaid && (
              <button
                type="button"
                className="button button-dark"
                disabled={paymentBusy}
                onClick={() => launchRazorpayForOrder(order)}
              >
                <CreditCard size={15}/> {paymentBusy ? "Opening Razorpay…" : "Complete Razorpay payment"}
              </button>
            )}
            <Link className={isOnline && !isPaid ? "button button-outline" : "button button-dark"} href="/portal/orders">
              Follow your order <ArrowRight size={16}/>
            </Link>
            <Link className="button button-outline" href="/shop">Back to the shop</Link>
          </div>
        </div>

        {rzpSession && (
          <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="rzp-sim-title">
            <div className="modal-card">
              <div className="modal-head">
                <div>
                  <span className="eyebrow">Razorpay Test Simulator</span>
                  <h2 id="rzp-sim-title">Yashoda Masale · {formatPaiseToInr(rzpSession.amount_paise)}</h2>
                  <small>Order {order.order_number} · Session {rzpSession.razorpay_order_id}</small>
                </div>
                <button type="button" className="icon-close" onClick={() => setRzpSession(null)} aria-label="Close payment modal">
                  <X size={18}/>
                </button>
              </div>
              <div className="data-caveat">
                <Lock size={15}/>
                <p>Zero card numbers stored (rules.md §12 / D-009). Real gateways stay hosted inside Razorpay; this offline simulator exercises signed HMAC verification.</p>
              </div>
              <div className="sim-channel-grid" role="radiogroup" aria-label="Simulated payment channel">
                {(
                  [
                    { id: "upi", label: "UPI / QR", note: "GPay, PhonePe, BHIM" },
                    { id: "card", label: "Credit / Debit Card", note: "Hosted Visa / Mastercard / RuPay" },
                    { id: "netbanking", label: "Netbanking", note: "HDFC, SBI, ICICI & more" },
                  ] as const
                ).map(item => (
                  <button
                    key={item.id}
                    type="button"
                    className={simChannel === item.id ? "sim-channel is-active" : "sim-channel"}
                    onClick={() => setSimChannel(item.id)}
                  >
                    <strong>{item.label}</strong>
                    <small>{item.note}</small>
                  </button>
                ))}
              </div>
              {paymentFeedback && <div className="form-error" role="alert">{paymentFeedback}</div>}
              <div className="modal-actions">
                <button
                  type="button"
                  className="button button-dark"
                  disabled={paymentBusy}
                  onClick={() => runSimulatorOutcome("success")}
                >
                  <ShieldCheck size={15}/> {paymentBusy ? "Verifying HMAC…" : `Authorize ${simChannel.toUpperCase()} Payment`}
                </button>
                <button
                  type="button"
                  className="button button-outline"
                  disabled={paymentBusy}
                  onClick={() => runSimulatorOutcome("failure")}
                >
                  Simulate Failure
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return <>
    <section className="page-hero">
      <div className="page-hero-inner">
        <div className="breadcrumbs"><Link href="/">Home</Link> / Your bag</div>
        <span className="eyebrow">A good choice</span>
        <h1>Your bag &amp; checkout.</h1>
        <p>Pack sizes and current prices are refreshed from SpiceChain before you confirm delivery and payment.</p>
      </div>
    </section>
    <section className="content-section">
      {loading ? <LoadingState label="Checking current pack details" variant="rows" rows={3}/> : error ? <ErrorState message={error} retry={() => window.location.reload()}/> : !lines.length ? (
        <div className="panel">
          <div className="panel-heading"><div><span className="eyebrow">Your Yashoda bag</span><h2>It’s a little quiet in here.</h2><p>Find a spice to get your next meal started.</p></div></div>
          <Link className="button button-dark" href="/shop">Explore the shop <ArrowRight size={16}/></Link>
        </div>
      ) : (
        <div className="split-layout">
          <div className="checkout-main-stack">
            <div className="panel">
              <div className="panel-heading"><div><span className="eyebrow">Step 1 · Your selection</span><h2>Good things, coming up.</h2></div><span>{count} packs</span></div>
              {lines.map((line, index) => {
                const item = byId.get(line.variantId);
                const inputValue = drafts[line.variantId] ?? String(line.quantity);
                return item ? (
                  <div className="cart-row" key={line.variantId}>
                    <div><strong className="cart-row-name">{item.productName}</strong><small>{item.pack_size_g} g · {item.sku}</small></div>
                    <label>
                      <span className="sr-only">Quantity for {item.productName}</span>
                      <input className="quantity-input" type="number" min={0.001} max={10000} step={0.001} value={inputValue} onChange={event => {
                        const raw = event.target.value;
                        setDrafts(prev => ({ ...prev, [line.variantId]: raw }));
                        if (raw.trim() === "") return;
                        const parsed = Number(raw);
                        if (Number.isFinite(parsed) && parsed > 0) setQuantity(line.variantId, parsed);
                      }} onBlur={() => {
                        setDrafts(prev => {
                          if (!(line.variantId in prev)) return prev;
                          const next = { ...prev };
                          delete next[line.variantId];
                          return next;
                        });
                      }}/>
                    </label>
                    <strong>{formatINR(lineTotals[index])}</strong>
                  </div>
                ) : (
                  <div className="cart-row" key={line.variantId}>
                    <div><strong>Pack unavailable</strong><small>It may have been removed from the active catalogue.</small></div>
                    <button className="button button-outline button-small" onClick={() => setQuantity(line.variantId, 0)}>Remove</button>
                  </div>
                );
              })}
              <button className="text-action" onClick={clear}>Empty my bag</button>
            </div>

            {user && (
              <form id="checkout-address-form" className="panel" onSubmit={checkout}>
                <div className="panel-heading">
                  <div>
                    <span className="eyebrow">Step 2 · Delivery address</span>
                    <h2>Where should we deliver?</h2>
                    {savedAddressLoaded && <p className="checkout-prefill-note">Pre-filled with your last saved delivery address.</p>}
                  </div>
                  <MapPin size={19}/>
                </div>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="ship-name">Recipient name</label>
                    <input id="ship-name" required value={recipientName} onChange={e => setRecipientName(e.target.value)} placeholder="Full name"/>
                    {fieldErrors.recipient_name && <small className="form-error">{fieldErrors.recipient_name}</small>}
                  </div>
                  <div className="field">
                    <label htmlFor="ship-phone">Mobile number</label>
                    <input id="ship-phone" required inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="10-digit Indian mobile"/>
                    {fieldErrors.phone && <small className="form-error">{fieldErrors.phone}</small>}
                  </div>
                  <div className="field field-wide">
                    <label htmlFor="ship-line1">Address line 1</label>
                    <input id="ship-line1" required value={addressLine1} onChange={e => setAddressLine1(e.target.value)} placeholder="House / shop no., building, street"/>
                    {fieldErrors.address_line1 && <small className="form-error">{fieldErrors.address_line1}</small>}
                  </div>
                  <div className="field field-wide">
                    <label htmlFor="ship-line2">Landmark / Address line 2 (optional)</label>
                    <input id="ship-line2" value={addressLine2} onChange={e => setAddressLine2(e.target.value)} placeholder="Area, colony, nearby landmark"/>
                  </div>
                  <div className="field">
                    <label htmlFor="ship-city">City / Town</label>
                    <input id="ship-city" required value={city} onChange={e => setCity(e.target.value)} placeholder="Satara"/>
                    {fieldErrors.city && <small className="form-error">{fieldErrors.city}</small>}
                  </div>
                  <div className="field">
                    <label htmlFor="ship-state">State</label>
                    <input id="ship-state" required value={stateName} onChange={e => setStateName(e.target.value)} placeholder="Maharashtra"/>
                    {fieldErrors.state && <small className="form-error">{fieldErrors.state}</small>}
                  </div>
                  <div className="field">
                    <label htmlFor="ship-pin">PIN code</label>
                    <input id="ship-pin" required inputMode="numeric" maxLength={6} value={postalCode} onChange={e => setPostalCode(e.target.value)} placeholder="415002"/>
                    {fieldErrors.postal_code && <small className="form-error">{fieldErrors.postal_code}</small>}
                  </div>
                  <div className="field catalog-check-box">
                    <label className="catalog-check">
                      <input type="checkbox" checked={saveAddress} onChange={e => setSaveAddress(e.target.checked)}/>
                      <span>Remember this address for future orders</span>
                    </label>
                  </div>
                </div>

                <div className="separator"/>
                <div className="panel-heading">
                  <div>
                    <span className="eyebrow">Step 3 · Payment option</span>
                    <h3>Choose how you would like to pay</h3>
                  </div>
                </div>
                <div className="payment-option-grid" role="radiogroup" aria-label="Checkout payment option">
                  <button
                    type="button"
                    className={paymentOption === "razorpay_online" ? "payment-option-card is-active" : "payment-option-card"}
                    onClick={() => setPaymentOption("razorpay_online")}
                  >
                    <CreditCard size={18}/>
                    <div>
                      <strong>Online via Razorpay</strong>
                      <small>Credit/Debit Card, UPI, or Netbanking (Hosted / Test Simulator · zero card data stored)</small>
                    </div>
                  </button>
                  <button
                    type="button"
                    className={paymentOption === "pay_on_delivery" ? "payment-option-card is-active" : "payment-option-card"}
                    onClick={() => setPaymentOption("pay_on_delivery")}
                  >
                    <Banknote size={18}/>
                    <div>
                      <strong>Pay on Delivery</strong>
                      <small>Pay by Cash or UPI/QR at your doorstep when the order arrives</small>
                    </div>
                  </button>
                </div>
              </form>
            )}
          </div>

          <aside className="panel cart-summary">
            <div className="panel-heading"><div><span className="eyebrow">Order summary</span><h2>Before we wrap it up.</h2></div></div>
            <div className="cart-summary-line"><span>Items</span><span>{count} packs</span></div>
            <div className="cart-summary-line"><span>Current catalogue subtotal</span><strong>{formatINR(subtotal)}</strong></div>
            {user && (
              <div className="cart-summary-line">
                <span>Payment</span>
                <span>{paymentOption === "razorpay_online" ? "Razorpay Online" : "Pay on Delivery"}</span>
              </div>
            )}
            <p className="form-note">Final prices are calculated by the backend for your account at order time. Card details are never stored on our servers.</p>
            {hasMissingVariant && <div className="form-error">Remove unavailable packs before checkout.</div>}
            {checkoutError && <div className="form-error" role="alert">{checkoutError}</div>}
            {user ? (
              <button
                type="submit"
                form="checkout-address-form"
                className="button button-dark button-full"
                disabled={placing || hasMissingVariant}
              >
                {placing
                  ? "Placing order…"
                  : paymentOption === "razorpay_online"
                    ? "Place order & pay with Razorpay"
                    : "Place Pay on Delivery order"}{" "}
                <ArrowRight size={15}/>
              </button>
            ) : (
              <Link className="button button-dark button-full" href="/account/login?next=/cart">
                Sign in to continue <ArrowRight size={15}/>
              </Link>
            )}
          </aside>
        </div>
      )}
    </section>
  </>;
}
