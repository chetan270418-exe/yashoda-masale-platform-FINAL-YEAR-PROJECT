"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { apiRequest, createOrder, formatINR, multiplyMoney, sumMoney } from "@/lib/api";
import type { Order, Product, Variant } from "@/lib/types";
import { useAuth, useCart } from "@/components/providers";
import { ErrorState, LoadingState } from "@/components/api-feedback";

type CatalogVariant = Variant & { productName: string };

export function CartPage() {
  const { lines, count, setQuantity, clear } = useCart();
  const { user } = useAuth();
  const [catalog, setCatalog] = useState<CatalogVariant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [placing, setPlacing] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [checkoutError, setCheckoutError] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});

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

  const byId = useMemo(() => new Map(catalog.map(variant => [variant.id, variant])), [catalog]);
  const lineTotals = lines.map(line => {
    const price = byId.get(line.variantId)?.price;
    return price === null || price === undefined ? null : multiplyMoney(price, line.quantity);
  });
  const subtotal = lineTotals.some(value => value === null)
    ? null
    : sumMoney(lineTotals.filter((value): value is string => value !== null));
  const hasMissingVariant = lines.some(line => !byId.has(line.variantId));

  async function checkout() {
    setCheckoutError(""); setPlacing(true);
    try {
      const orderType = user && ["dealer", "distributor"].includes(user.role_name.toLowerCase()) ? "wholesale" : "sales";
      const created = await createOrder(lines.map(line => ({ variant_id: line.variantId, quantity: line.quantity.toFixed(3) })), orderType);
      setOrder(created); clear();
    } catch (reason) { setCheckoutError(reason instanceof Error ? reason.message : "The order could not be placed."); }
    finally { setPlacing(false); }
  }

  if (order) return <div className="order-confirmation"><CheckCircle2 size={38}/><span className="eyebrow">Order placed</span><h1>Thank you for your order.</h1><p>Order <strong>{order.order_number}</strong> was created. SpiceChain recorded the order total as {formatINR(order.total_amount)}.</p><div className="link-row"><Link className="button button-dark" href="/portal/orders">Follow your order <ArrowRight size={16}/></Link><Link className="button button-outline" href="/shop">Back to the shop</Link></div></div>;

  return <><section className="page-hero"><div className="page-hero-inner"><div className="breadcrumbs"><Link href="/">Home</Link> / Your bag</div><span className="eyebrow">A good choice</span><h1>Your bag.</h1><p>Pack sizes and current prices are refreshed from SpiceChain before you order.</p></div></section>
    <section className="content-section">{loading ? <LoadingState label="Checking current pack details" variant="rows" rows={3}/> : error ? <ErrorState message={error} retry={() => window.location.reload()}/> : !lines.length ? <div className="panel"><div className="panel-heading"><div><span className="eyebrow">Your Yashoda bag</span><h2>It’s a little quiet in here.</h2><p>Find a spice to get your next meal started.</p></div></div><Link className="button button-dark" href="/shop">Explore the shop <ArrowRight size={16}/></Link></div> : <div className="split-layout"><div className="panel"><div className="panel-heading"><div><span className="eyebrow">Your selection</span><h2>Good things, coming up.</h2></div><span>{count} packs</span></div>
      {lines.map((line, index) => {
        const item = byId.get(line.variantId);
        const inputValue = drafts[line.variantId] ?? String(line.quantity);
        return item ? <div className="cart-row" key={line.variantId}><div><strong className="cart-row-name">{item.productName}</strong><small>{item.pack_size_g} g · {item.sku}</small></div><label><span className="sr-only">Quantity for {item.productName}</span><input className="quantity-input" type="number" min={0.001} max={10000} step={0.001} value={inputValue} onChange={event => {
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
        }}/></label><strong>{formatINR(lineTotals[index])}</strong></div> : <div className="cart-row" key={line.variantId}><div><strong>Pack unavailable</strong><small>It may have been removed from the active catalogue.</small></div><button className="button button-outline button-small" onClick={() => setQuantity(line.variantId,0)}>Remove</button></div>;
      })}
      <button className="text-action" onClick={clear}>Empty my bag</button>
    </div><aside className="panel cart-summary"><div className="panel-heading"><div><span className="eyebrow">Order summary</span><h2>Before we wrap it up.</h2></div></div><div className="cart-summary-line"><span>Items</span><span>{count} packs</span></div><div className="cart-summary-line"><span>Current catalogue subtotal</span><strong>{formatINR(subtotal)}</strong></div><p className="form-note">Final prices are calculated by the backend for your account at order time. Delivery and tax details depend on backend support.</p>{hasMissingVariant && <div className="form-error">Remove unavailable packs before checkout.</div>}{checkoutError && <div className="form-error" role="alert">{checkoutError}</div>}{user ? <button className="button button-dark button-full" disabled={placing || hasMissingVariant} onClick={checkout}>{placing ? "Placing order…" : "Place my order"} <ArrowRight size={15}/></button> : <Link className="button button-dark button-full" href="/account/login?next=/cart">Sign in to continue <ArrowRight size={15}/></Link>}</aside></div>}</section>
  </>;
}
