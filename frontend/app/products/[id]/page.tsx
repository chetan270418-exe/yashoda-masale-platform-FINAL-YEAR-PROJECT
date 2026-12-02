import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getProduct } from "@/lib/api";
import type { Product } from "@/lib/types";
import { ProductDetailView } from "@/components/product-actions";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  try { const product = await getProduct(id); return { title: product.name, description: product.description || `Explore ${product.name} from Yashoda Masale.` }; }
  catch { return { title: "Spice details" }; }
}

async function loadProduct(id: string): Promise<Product | null> {
  try { return await getProduct(id); } catch { return null; }
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await loadProduct(id);
  if (!product) return <section className="content-section product-not-found"><Link className="underlined-link" href="/shop"><ArrowLeft size={15}/> Back to the shop</Link><h1>We couldn’t find that spice.</h1><p>It may have moved, or the catalogue may be unavailable right now.</p></section>;
  return <ProductDetailView product={product}/>;
}
