"use client";

import { Check, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useCart } from "@/components/providers";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { getProduct, formatINR } from "@/lib/api";
import type { Product } from "@/lib/types";
import { useAuth } from "@/components/providers";

export function AddProductButton({ variantId }: { variantId: string }) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  return <button className="button button-outline button-small" onClick={() => { add(variantId); setAdded(true); window.setTimeout(() => setAdded(false), 1800); }}>{added ? <Check size={14}/> : <Plus size={14}/>} {added ? "Added" : "Add to bag"}</button>;
}

export function ProductDetailView({ product: initialProduct }: { product: Product }) {
  const { user } = useAuth();
  const [product, setProduct] = useState(initialProduct);
  useEffect(() => {
    let alive = true;
    getProduct(initialProduct.id).then(value => { if (alive) setProduct(value); }).catch(() => undefined);
    return () => { alive = false; };
  }, [initialProduct.id, user?.role_name]);
  return <section className="content-section product-detail"><div className="breadcrumbs"><Link href="/">Home</Link> / <Link href="/shop">Shop</Link> / {product.name}</div><div className="product-detail-grid"><div className="product-detail-art"><span className="product-detail-seal">Y</span><span className="eyebrow">{product.category_name || "Yashoda Masale"}</span></div><div className="product-detail-copy"><span className="eyebrow">From our pantry</span><h1>{product.name}</h1><p>{product.description || "A familiar favourite from the Yashoda Masale collection."}</p><div className="separator"/><div className="product-variant-list"><h2>Choose a pack</h2>{product.variants.filter(item => item.is_active).map(variant => <div className="variant-row" key={variant.id}><div><strong>{variant.pack_size_g} g</strong><small>SKU {variant.sku}</small></div><strong className="variant-price">{formatINR(variant.price)}</strong><AddProductButton variantId={variant.id}/></div>)}</div><div className="product-assurance"><ShieldCheck size={17}/><span>Recorded batch information is available through the QR link printed on the pack, when provided.</span></div></div></div></section>;
}
