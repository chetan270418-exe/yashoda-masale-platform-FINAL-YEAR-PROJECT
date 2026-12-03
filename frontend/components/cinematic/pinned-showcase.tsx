"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import { ArrowUpRight } from "lucide-react";
import { useScrollTimeline } from "@/lib/motion/use-scroll-timeline";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";
import { setPendingProductTransition } from "@/lib/motion/product-transition";
import type { Product } from "@/lib/types";
import { formatINR } from "@/lib/api";
import { productFallbackImage } from "@/lib/product-images.mjs";
import { imageBlurProps } from "@/lib/image-blur.mjs";

/**
 * The pinned product showcase.
 *
 * A sticky stage whose horizontal rail is scrubbed by the vertical scroll, the
 * same mechanism as the journey sequence. Each card shows the live catalogue
 * price for the visitor's role. When reduced motion is requested, the stage
 * renders as a static grid instead of hijacking scroll.
 */
export function PinnedShowcase({ products }: { products: Product[] }) {
  const sectionRef = useRef<HTMLElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  const onUpdate = useCallback(({ progress }: { progress: number }) => {
    const rail = railRef.current;
    const stage = sectionRef.current;
    if (!rail || !stage || reduced) return;
    const distance = Math.max(0, rail.scrollWidth - stage.clientWidth);
    stage.style.setProperty("--rail-shift", `${(progress * distance).toFixed(1)}px`);
  }, [reduced]);

  useEffect(() => {
    if (reduced && sectionRef.current) {
      sectionRef.current.style.setProperty("--rail-shift", "0px");
    }
  }, [reduced]);

  useScrollTimeline(sectionRef, { phases: 1, disabled: reduced, onUpdate });

  if (products.length < 2) return null;

  return (
    <section
      className={`showcase${reduced ? " is-reduced" : ""}`}
      id="showcase"
      ref={sectionRef}
      aria-label="A few of our spices"
    >
      <div className="showcase-stage">
        <div className="showcase-head page-width">
          <span className="eyebrow">The pantry</span>
          <h2>Some to start with.</h2>
          <p>Prices are the ones your role sees. Sign in to see your own list.</p>
        </div>

        <div className="showcase-rail" ref={railRef}>
          {products.map((product, index) => {
            const variant = product.variants.find(item => item.is_active);
            const image = variant?.image_url || productFallbackImage(product.id);
            return (
              <Link
                className="showcase-card"
                href={`/products/${product.id}`}
                key={product.id}
                style={{ "--card-index": index } as CSSProperties}
                onClick={event => {
                  if (reduced || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                  setPendingProductTransition(product.id, event.currentTarget.querySelector(".showcase-card-media"));
                }}
              >
                <span className="showcase-card-media">
                  <Image src={image} alt={product.name} fill sizes="(max-width: 760px) 70vw, 24vw" className="showcase-card-image" {...imageBlurProps("cream")}/>
                </span>
                <span className="showcase-card-copy">
                  <span className="showcase-card-name">{product.name}</span>
                  <span className="showcase-card-meta">
                    {variant ? `${variant.pack_size_g} g` : product.category_name}
                    {variant ? ` · ${formatINR(variant.price)}` : ""}
                  </span>
                  <span className="showcase-card-go" aria-hidden="true"><ArrowUpRight size={16}/></span>
                </span>
              </Link>
            );
          })}
        </div>

        <div className="showcase-progress" aria-hidden="true"><span/></div>
        {reduced ? <p className="sr-only">A horizontal list of our spices.</p> : null}
      </div>
      <div className="showcase-track" aria-hidden="true"/>
    </section>
  );
}
