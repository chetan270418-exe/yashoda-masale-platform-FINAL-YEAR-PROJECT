"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Plus } from "lucide-react";
import { useState } from "react";
import type { CSSProperties, MouseEvent } from "react";
import { useCart } from "@/components/providers";
import type { Product } from "@/lib/types";
import { formatINR } from "@/lib/api";
import { productFallbackImage } from "@/lib/product-images.mjs";
import { imageBlurProps } from "@/lib/image-blur.mjs";
import { setPendingProductTransition } from "@/lib/motion/product-transition";
import { launchSpiceBurst } from "@/components/motion/fly-to-bag";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";
import { SplitText } from "@/components/motion/split-text";

export function ProductCard({ product, index = 0 }: { product: Product; index?: number }) {
  const { add } = useCart();
  const reduced = useReducedMotion();
  const variant = product.variants.find(item => item.is_active);
  const image = variant?.image_url || productFallbackImage(product.id);

  function captureTransition(event: MouseEvent<HTMLAnchorElement>) {
    if (reduced || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const art = event.currentTarget.closest(".product-card")?.querySelector(".product-art") ?? null;
    setPendingProductTransition(product.id, art);
  }

  return <article className="product-card" style={{ "--card-index": index } as CSSProperties}>
    <Link href={`/products/${product.id}`} className="product-art" aria-label={`View ${product.name}`} onClick={captureTransition}>
      <Image className="product-image" src={image} alt={product.name} fill sizes="(max-width: 760px) 44vw, 22vw" {...imageBlurProps("cream")}/>
    </Link>
    <div className="product-meta"><div><span className="eyebrow">{product.category_name || "Small-batch spice"}</span><h3><Link href={`/products/${product.id}`} onClick={captureTransition}><SplitText text={product.name} stagger={0.04}/></Link></h3></div><Link className="icon-link" href={`/products/${product.id}`} aria-label={`View ${product.name}`} onClick={captureTransition}><ArrowUpRight size={17}/></Link></div>
    <div className="product-buy"><span>{variant ? `${variant.pack_size_g} g · ${formatINR(variant.price)}` : "Available in store"}</span>{variant && <button className="add-button" onClick={event => { launchSpiceBurst(event.currentTarget); add(variant.id); }} aria-label={`Add ${product.name} to bag`}><Plus size={16}/><span>Add</span></button>}</div>
  </article>;
}

export function ProductGrid({
  products,
  limit,
  compact = false,
  onResetFilter,
}: {
  products: Product[];
  limit?: number;
  compact?: boolean;
  onResetFilter?: () => void;
}) {
  const [query, setQuery] = useState("");
  const visible = products.filter(product => product.name.toLowerCase().includes(query.toLowerCase())).slice(0, limit);
  if (!products.length) {
    return (
      <div className="catalog-empty">
        <span className="eyebrow">A fresh shelf is on the way</span>
        <h3>{onResetFilter ? "No spices in this family right now." : "Our catalogue will appear here."}</h3>
        <p>
          {onResetFilter
            ? "Pick another spice family or return to the full collection."
            : "Product names and pack sizes come directly from SpiceChain. Check back once the catalogue API is available."}
        </p>
        <div className="catalog-empty-actions">
          {onResetFilter ? (
            <button type="button" className="button button-dark button-small" onClick={onResetFilter}>Show all spices</button>
          ) : (
            <>
              <Link className="button button-outline button-small" href="/trace">Trace a batch</Link>
              {!compact ? <button type="button" className="button button-dark button-small" onClick={() => window.location.reload()}>Refresh catalogue</button> : null}
            </>
          )}
        </div>
      </div>
    );
  }
  return <>
    {!compact && <div className="catalog-tools"><label className="search-box"><span className="sr-only">Search spices</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Find a favourite spice"/></label><span>{visible.length} {visible.length === 1 ? "spice" : "spices"}</span></div>}
    {visible.length
      ? <div className="product-grid">{visible.map((product, index) => <ProductCard key={product.id} product={product} index={index}/>)}</div>
      : (
        <div className="catalog-empty compact-empty">
          <p>No spices match “{query}”. Try another name or reset your filters.</p>
          <div className="catalog-empty-actions">
            <button type="button" className="button button-outline button-small" onClick={() => setQuery("")}>Clear search</button>
            {onResetFilter ? <button type="button" className="button button-dark button-small" onClick={() => { setQuery(""); onResetFilter(); }}>Show all spices</button> : null}
          </div>
        </div>
      )}
  </>;
}
