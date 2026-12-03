import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CatalogBrowser } from "@/components/catalog-browser";
import { EmptyState } from "@/components/api-feedback";
import { LineMask } from "@/components/motion/line-mask";
import { GoldSweep } from "@/components/motion/gold-sweep";
import { apiRequest } from "@/lib/api";
import { imageBlurProps } from "@/lib/image-blur.mjs";
import type { Category, Product } from "@/lib/types";

export const metadata: Metadata = { title: "Shop spices" };
export const dynamic = "force-dynamic";

async function loadCatalog() {
  try {
    const [products, categories] = await Promise.all([
      apiRequest<Product[]>("/products", {}, null),
      apiRequest<Category[]>("/categories", {}, null),
    ]);
    return { products, categories, error: "" };
  } catch (error) {
    return { products: [], categories: [], error: error instanceof Error ? error.message : "The catalogue is unavailable." };
  }
}

export default async function ShopPage() {
  const { products, categories, error } = await loadCatalog();
  return <>
    <section className="shop-hero">
      <div className="shop-hero-inner page-width">
        <div className="shop-hero-copy">
          <div className="breadcrumbs"><Link href="/">Home</Link> / Shop</div>
          <span className="eyebrow">Made for the everyday</span>
          <LineMask as="h1" lines={["A pantry full of", <GoldSweep key="p">possibility.</GoldSweep>]}/>
          <p>Find a favourite for tonight&rsquo;s dinner, your next slow Sunday, and all the meals in between.</p>
          <span className="shop-hero-note">Photographs are illustrative. Product images and prices come from the live catalogue.</span>
        </div>
        <div className="shop-hero-media">
          <Image src="/images/shop/shop-hero.jpg" alt="Brass and terracotta bowls of spices on dark slate" fill priority sizes="(max-width: 900px) 100vw, 46vw" className="shop-hero-image" {...imageBlurProps("dark")}/>
        </div>
      </div>
    </section>

    <section className="shop-band">
      <div className="content-section shop-content-inner">
        <div className="catalog-intro"><div><span className="eyebrow">Yashoda Masale collection</span><h2>Choose your flavour.</h2></div><p>Prices and pack sizes are loaded from the current SpiceChain catalogue.</p></div>
        {error
          ? <EmptyState title="The catalogue is taking a pause." detail={error} action={<Link href="/shop" className="underlined-link">Try again</Link>}/>
          : <CatalogBrowser products={products} categories={categories}/>}
      </div>
    </section>
  </>;
}
