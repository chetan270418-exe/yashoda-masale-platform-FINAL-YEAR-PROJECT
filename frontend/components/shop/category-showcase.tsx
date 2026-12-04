"use client";

import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import { ImageMask } from "@/components/motion/image-mask";
import { ParallaxImage } from "@/components/motion/parallax-image";
import { getCategoryMedia } from "@/lib/category-images";
import type { Category } from "@/lib/types";

type CategoryShowcaseProps = {
  categories: Category[];
  active: string;
  onSelect: (id: string) => void;
};

/**
 * The category row on the shop page.
 *
 * Each category is a card with a photograph that is revealed by a mask and
 * drifts against the scroll. Clicking a card filters the catalogue below.
 */
export function CategoryShowcase({ categories, active, onSelect }: CategoryShowcaseProps) {
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const row = rowRef.current;
    if (!row || typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = row.getBoundingClientRect();
      const viewport = window.innerHeight || 1;
      const progress = Math.min(1, Math.max(0, (viewport - rect.top) / (viewport + rect.height)));
      row.style.setProperty("--row-progress", progress.toFixed(3));
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(update); };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  if (!categories.length) return null;

  return (
    <div className="category-showcase" ref={rowRef}>
      {categories.map((category, index) => {
        const { image, alt } = getCategoryMedia(category.name, index);
        const isActive = active === category.id;
        return (
          <button
            key={category.id}
            type="button"
            className={`category-card ${isActive ? "is-active" : ""}`}
            style={{ "--card-index": index } as CSSProperties}
            onClick={() => onSelect(category.id)}
            aria-pressed={isActive}
          >
            <span className="category-card-media">
              <ImageMask delay={Math.min(index, 5) * 0.05}>
                <ParallaxImage src={image} alt={alt} sizes="(max-width: 760px) 88vw, 30vw" strength={0.14} blurTone="dark" />
              </ImageMask>
              <span className="category-card-veil" />
            </span>
            <span className="category-card-copy">
              <span className="category-card-name">{category.name}</span>
              <span className="category-card-cta">{isActive ? "Showing" : "View"}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
