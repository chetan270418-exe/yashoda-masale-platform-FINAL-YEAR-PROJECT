"use client";

import { useEffect, useMemo, useState } from "react";
import type { Category, Product } from "@/lib/types";
import { ProductGrid } from "@/components/product-grid";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/components/providers";
import { CategoryShowcase } from "@/components/shop/category-showcase";

export function CatalogBrowser({ products, categories }: { products: Product[]; categories: Category[] }) {
  const { user } = useAuth();
  const [currentProducts, setCurrentProducts] = useState(products);
  const [currentCategories, setCurrentCategories] = useState(categories);
  const [active, setActive] = useState("all");

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("category");
    if (requested && categories.some(category => category.id === requested)) {
      setActive(requested);
    }
  }, [categories]);

  useEffect(() => {
    let alive = true;
    Promise.all([apiRequest<Product[]>("/products"), apiRequest<Category[]>("/categories")]).then(([nextProducts,nextCategories]) => {
      if (alive) { setCurrentProducts(nextProducts); setCurrentCategories(nextCategories); }
    }).catch(() => undefined);
    return () => { alive = false; };
  }, [user?.role_name]);
  const visible = useMemo(() => active === "all" ? currentProducts : currentProducts.filter(product => product.category_id === active), [currentProducts, active]);
  return <>
    <CategoryShowcase
      categories={currentCategories}
      active={active}
      onSelect={id => setActive(current => current === id ? "all" : id)}
    />
    <div className="category-pills" aria-label="Filter catalogue by category">
      <button className={active === "all" ? "is-active" : ""} onClick={() => setActive("all")}>All spices</button>
      {currentCategories.map(category => <button key={category.id} className={active === category.id ? "is-active" : ""} onClick={() => setActive(category.id)}>{category.name}</button>)}
    </div>
    <ProductGrid products={visible} onResetFilter={active !== "all" ? () => setActive("all") : undefined}/>
  </>;
}
