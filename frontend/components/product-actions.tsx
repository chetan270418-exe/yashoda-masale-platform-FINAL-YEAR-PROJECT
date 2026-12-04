"use client";

import Image from "next/image";
import Link from "next/link";
import { Check, Plus, ShieldCheck } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useAuth, useCart } from "@/components/providers";
import { getProduct, formatINR } from "@/lib/api";
import { imageBlurProps } from "@/lib/image-blur.mjs";
import { computeFlipTransform } from "@/lib/motion/progress.mjs";
import { consumePendingProductTransition } from "@/lib/motion/product-transition";
import { launchSpiceBurst } from "@/components/motion/fly-to-bag";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";
import { productFallbackImage } from "@/lib/product-images.mjs";
import type { Product } from "@/lib/types";

export function AddProductButton({ variantId }: { variantId: string }) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  return <button className="button button-outline button-small" onClick={event => { launchSpiceBurst(event.currentTarget); add(variantId); setAdded(true); window.setTimeout(() => setAdded(false), 1800); }}>{added ? <Check size={14}/> : <Plus size={14}/>} {added ? "Added" : "Add to bag"}</button>;
}

export function ProductDetailView({ product: initialProduct }: { product: Product }) {
  const { user } = useAuth();
  const reduced = useReducedMotion();
  const artRef = useRef<HTMLDivElement>(null);
  const [product, setProduct] = useState(initialProduct);

  useEffect(() => {
    let alive = true;
    getProduct(initialProduct.id).then(value => { if (alive) setProduct(value); }).catch(() => undefined);
    return () => { alive = false; };
  }, [initialProduct.id, user?.role_name]);

  useLayoutEffect(() => {
    const el = artRef.current;
    if (!el) return;
    const pending = consumePendingProductTransition(initialProduct.id);
    if (reduced || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    if (!pending) {
      el.classList.add("is-entering");
      return;
    }

    const targetRect = el.getBoundingClientRect();
    const flip = computeFlipTransform(pending.rect, targetRect);
    if (!flip) return;

    el.style.transition = "none";
    el.style.transformOrigin = "center center";
    el.style.transform = `translate3d(${flip.dx.toFixed(2)}px, ${flip.dy.toFixed(2)}px, 0) scale(${flip.scaleX.toFixed(4)}, ${flip.scaleY.toFixed(4)})`;
    el.style.opacity = "0.92";
    void el.getBoundingClientRect();

    el.style.transition = "transform 520ms cubic-bezier(.22, 1, .36, 1), opacity 320ms ease";
    el.style.transform = "translate3d(0, 0, 0) scale(1, 1)";
    el.style.opacity = "1";

    const timer = window.setTimeout(() => {
      el.style.transition = "";
      el.style.transformOrigin = "";
      el.style.transform = "";
      el.style.opacity = "";
    }, 560);

    return () => {
      window.clearTimeout(timer);
      el.style.transition = "";
      el.style.transformOrigin = "";
      el.style.transform = "";
      el.style.opacity = "";
    };
  }, [initialProduct.id, reduced]);

  const activeVariants = product.variants.filter(item => item.is_active);
  const image = activeVariants.find(item => item.image_url)?.image_url || productFallbackImage(product.id);

  return <section className="content-section product-detail"><div className="breadcrumbs"><Link href="/">Home</Link> / <Link href="/shop">Shop</Link> / {product.name}</div><div className="product-detail-grid"><div ref={artRef} className="product-detail-art"><Image src={image} alt={product.name} fill priority sizes="(max-width: 760px) 100vw, 44vw" className="product-detail-photo" {...imageBlurProps("cream")}/><span className="product-detail-caption">{product.category_name || "Yashoda Masale"} · Illustrative spice photography</span></div><div className="product-detail-copy"><span className="eyebrow">From our pantry</span><h1>{product.name}</h1><p>{product.description || "A familiar favourite from the Yashoda Masale collection."}</p><div className="separator"/><div className="product-variant-list"><h2>Choose a pack</h2>{activeVariants.map(variant => <div className="variant-row" key={variant.id}><div><strong>{variant.pack_size_g} g</strong><small>SKU {variant.sku}</small></div><strong className="variant-price">{formatINR(variant.price)}</strong><AddProductButton variantId={variant.id}/></div>)}</div><div className="product-assurance"><ShieldCheck size={17}/><span>Recorded batch information is available through the QR link printed on the pack, when provided.</span></div></div></div></section>;
}
