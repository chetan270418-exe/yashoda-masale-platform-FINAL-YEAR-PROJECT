"use client";

import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { apiRequest, formatINR, multiplyMoney, sumMoney } from "@/lib/api";
import type { Product, Variant } from "@/lib/types";
import { useAuth, useCart } from "@/components/providers";

type CatalogVariant = Variant & { productName: string };

/**
 * The mini cart drawer and its undo toast.
 *
 * The drawer resolves names, pack sizes and prices from the live catalogue, so
 * the figure it shows is the same one the checkout uses.
 */
export function CartDrawer() {
  const { user } = useAuth();
  const { lines, count, open, setOpen, setQuantity, clear, notice, dismissNotice, undoNotice } = useCart();
  const [catalog, setCatalog] = useState<CatalogVariant[]>([]);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const [catalogError, setCatalogError] = useState(false);

  useEffect(() => {
    if (!open && lines.length === 0) return;
    let alive = true;
    setCatalogError(false);
    apiRequest<Product[]>("/products")
      .then(products => {
        if (!alive) return;
        setCatalog(products.flatMap(product => product.variants
          .filter(variant => variant.is_active)
          .map(variant => ({ ...variant, productName: product.name }))));
        setCatalogLoaded(true);
      })
      .catch(() => { if (alive) setCatalogError(true); });
    return () => { alive = false; };
  }, [open, lines.length, user?.role_name]);

  const byId = useMemo(() => new Map(catalog.map(variant => [variant.id, variant])), [catalog]);
  const totals = lines.map(line => {
    const price = byId.get(line.variantId)?.price;
    return price === null || price === undefined ? null : multiplyMoney(price, line.quantity);
  });
  const subtotal = totals.some(value => value === null)
    ? null
    : sumMoney(totals.filter((value): value is string => value !== null));

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(dismissNotice, 5200);
    return () => window.clearTimeout(timer);
  }, [notice, dismissNotice]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  return <>
    <div className={`drawer-scrim ${open ? "is-open" : ""}`} onClick={() => setOpen(false)} aria-hidden="true"/>
    <aside className={`cart-drawer ${open ? "is-open" : ""}`} aria-label="Your bag" aria-hidden={!open}>
      <div className="cart-drawer-head">
        <div><span className="eyebrow">Your bag</span><h2>{count ? `${count} ${count === 1 ? "pack" : "packs"}` : "Nothing yet"}</h2></div>
        <button className="drawer-close" onClick={() => setOpen(false)} aria-label="Close the bag"><X size={20}/></button>
      </div>

      {lines.length ? (
        <>
          <div className="cart-drawer-lines">
            {lines.map((line, index) => {
              const item = byId.get(line.variantId);
              return (
                <div className="cart-drawer-line" key={line.variantId}>
                  <div className="cart-drawer-line-copy">
                    {item ? (
                      <>
                        <strong>{item.productName}</strong>
                        <small>{`${item.pack_size_g} g · ${item.sku}`}</small>
                      </>
                    ) : catalogError ? (
                      <>
                        <strong>Catalogue unavailable</strong>
                        <small>Could not reach SpiceChain right now.</small>
                      </>
                    ) : !catalogLoaded ? (
                      <div className="cart-drawer-skeleton" aria-label="Loading pack details">
                        <span className="skeleton skeleton-line"/>
                        <span className="skeleton skeleton-line short"/>
                      </div>
                    ) : (
                      <>
                        <strong>Pack unavailable</strong>
                        <small>It may have been removed from the catalogue.</small>
                      </>
                    )}
                  </div>
                  <div className="cart-drawer-line-controls">
                    {!item && catalogLoaded && !catalogError ? (
                      <button type="button" className="text-action" onClick={() => setQuantity(line.variantId, 0)}>Remove</button>
                    ) : (
                      <>
                        <button onClick={() => setQuantity(line.variantId, line.quantity - 1)} aria-label="Reduce quantity"><Minus size={14}/></button>
                        <span>{line.quantity}</span>
                        <button onClick={() => setQuantity(line.variantId, line.quantity + 1)} aria-label="Increase quantity"><Plus size={14}/></button>
                      </>
                    )}
                  </div>
                  <strong className="cart-drawer-line-total">{totals[index] === null ? "—" : formatINR(totals[index])}</strong>
                </div>
              );
            })}
          </div>
          <div className="cart-drawer-foot">
            <div className="cart-summary-line"><span>Current catalogue subtotal</span><strong>{subtotal === null ? "—" : formatINR(subtotal)}</strong></div>
            <p className="form-note">The final price is calculated by SpiceChain for your account when the order is placed.</p>
            <Link className="button button-dark button-full" href="/cart" onClick={() => setOpen(false)}>Go to my bag <ArrowRight size={15}/></Link>
            <button className="text-action" onClick={clear}>Empty my bag</button>
          </div>
        </>
      ) : (
        <div className="cart-drawer-empty">
          <ShoppingBag size={30}/>
          <h3>Your bag is empty.</h3>
          <p>Find a spice to get your next meal started.</p>
          <Link className="button button-dark" href="/shop" onClick={() => setOpen(false)}>Explore the shop <ArrowRight size={15}/></Link>
        </div>
      )}
    </aside>

    {notice ? (
      <div className="toast" role="status">
        <span>{notice.message}</span>
        <button onClick={undoNotice}>Undo</button>
        <button className="toast-close" onClick={dismissNotice} aria-label="Dismiss"><X size={14}/></button>
      </div>
    ) : null}
  </>;
}
