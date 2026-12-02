"use client";

import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import { useState } from "react";
import type { CSSProperties } from "react";
import { useCart } from "@/components/providers";
import type { Product } from "@/lib/types";
import { formatINR } from "@/lib/api";
import { SplitText } from "@/components/motion/split-text";

export function ProductCard({ product, index = 0 }: { product: Product; index?: number }) {
  const { add } = useCart();
  const variant = product.variants.find(item => item.is_active);
  return <article className="product-card" style={{ "--card-index": index } as CSSProperties}>
    <Link href={`/products/${product.id}`} className="product-art" aria-label={`View ${product.name}`}>
      <span className="product-art-mark">YM</span><span className="product-art-orbit"/><span className="product-art-label">{product.category_name || "Yashoda Masale"}</span>
      {variant?.image_url ? <img className="product-image" src={variant.image_url} alt={product.name}/> : <span className="product-art-seed" aria-hidden="true">✳</span>}
    </Link>
    <div className="product-meta"><div><span className="eyebrow">{product.category_name || "Small-batch spice"}</span><h3><Link href={`/products/${product.id}`}><SplitText text={product.name} stagger={0.04}/></Link></h3></div><Link className="icon-link" href={`/products/${product.id}`} aria-label={`View ${product.name}`}><ArrowUpRight size={17}/></Link></div>
    <div className="product-buy"><span>{variant ? `${variant.pack_size_g} g · ${formatINR(variant.price)}` : "Available in store"}</span>{variant && <button className="add-button" onClick={() => add(variant.id)} aria-label={`Add ${product.name} to bag`}><Plus size={16}/><span>Add</span></button>}</div>
  </article>;
}

export function ProductGrid({ products, limit, compact = false }: { products: Product[]; limit?: number; compact?: boolean }) {
  const [query, setQuery] = useState("");
  const visible = products.filter(product => product.name.toLowerCase().includes(query.toLowerCase())).slice(0, limit);
  if (!products.length) return <div className="catalog-empty"><span className="eyebrow">A fresh shelf is on the way</span><h3>Our catalogue will appear here.</h3><p>Product names and pack sizes come directly from SpiceChain. Check back once the catalogue API is available.</p></div>;
  return <>
    {!compact && <div className="catalog-tools"><label className="search-box"><span className="sr-only">Search spices</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Find a favourite spice"/></label><span>{visible.length} {visible.length === 1 ? "spice" : "spices"}</span></div>}
    {visible.length ? <div className="product-grid">{visible.map((product, index) => <ProductCard key={product.id} product={product} index={index}/>)}</div> : <div className="catalog-empty compact-empty">No spices match “{query}”. Try another name.</div>}
  </>;
}
