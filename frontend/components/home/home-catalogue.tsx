"use client";

import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { apiRequest } from "@/lib/api";
import type { Category, Product } from "@/lib/types";
import { useAuth } from "@/components/providers";
import { GoldSweep } from "@/components/motion/gold-sweep";
import { LineMask } from "@/components/motion/line-mask";
import { Reveal } from "@/components/motion/reveal";
import { ProductGrid } from "@/components/product-grid";
import { LiveCounters } from "@/components/cinematic/live-counters";
import { PinnedShowcase } from "@/components/cinematic/pinned-showcase";
import { CategoryRow } from "@/components/home/home-sections";

/**
 * Client-synced homepage catalogue sections.
 *
 * Renders immediately with server-fetched products and categories, then
 * refreshes with the signed-in visitor's token so Dealer/Distributor prices
 * appear on the homepage just as they do in `/shop`.
 */
export function HomeCatalogue({
  initialProducts,
  initialCategories,
}: {
  initialProducts: Product[];
  initialCategories: Category[];
}) {
  const { user } = useAuth();
  const [products, setProducts] = useState(initialProducts);
  const [categories, setCategories] = useState(initialCategories);

  useEffect(() => {
    let alive = true;
    Promise.all([
      apiRequest<Product[]>("/products"),
      apiRequest<Category[]>("/categories"),
    ])
      .then(([nextProducts, nextCategories]) => {
        if (!alive) return;
        setProducts(nextProducts);
        setCategories(nextCategories);
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [user?.role_name]);

  const packSizes = products.reduce(
    (total, product) => total + product.variants.filter(variant => variant.is_active).length,
    0,
  );

  return (
    <>
      <Reveal as="section" className="section section-products page-width" id="collection">
        <div className="section-heading">
          <div>
            <span className="eyebrow">The Yashoda pantry</span>
            <LineMask as="h2" lines={[<Fragment key="fav">Find your <GoldSweep>favourite.</GoldSweep></Fragment>]}/>
            <p>Everyday staples and bold new favourites, made for your kitchen.</p>
          </div>
          <Link className="underlined-link" href="/shop">View all spices <ArrowUpRight size={16}/></Link>
        </div>
        <ProductGrid products={products} limit={4} compact/>
      </Reveal>

      <LiveCounters stats={[
        { value: products.length, label: "spices in the catalogue" },
        { value: packSizes, label: "pack sizes" },
        { value: categories.length, label: "families" },
      ]}/>

      <CategoryRow categories={categories}/>

      <PinnedShowcase products={products.slice(0, 12)}/>
    </>
  );
}
