import type { Metadata } from "next";
import { CatalogBrowser } from "@/components/catalog-browser";
import { EmptyState } from "@/components/api-feedback";
import { apiRequest } from "@/lib/api";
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
    <section className="page-hero"><div className="page-hero-inner"><div className="breadcrumbs"><a href="/">Home</a> / Shop</div><span className="eyebrow">Made for the everyday</span><h1>A pantry full of possibility.</h1><p>Find a favourite for tonight’s dinner, your next slow Sunday, and all the meals in between.</p></div></section>
    <section className="content-section"><div className="catalog-intro"><div><span className="eyebrow">Yashoda Masale collection</span><h2>Choose your flavour.</h2></div><p>Prices and pack sizes are loaded from the current SpiceChain catalogue.</p></div>
      {error ? <EmptyState title="The catalogue is taking a pause." detail={error} action={<a href="/shop" className="underlined-link">Try again</a>}/> : <CatalogBrowser products={products} categories={categories}/>}
    </section>
  </>;
}
