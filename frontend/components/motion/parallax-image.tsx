"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import { imageBlurProps } from "@/lib/image-blur.mjs";

type ParallaxImageProps = {
  src: string;
  alt: string;
  className?: string;
  /** How far the image travels, as a fraction of the element height. */
  strength?: number;
  sizes?: string;
  priority?: boolean;
  /** Extra scale so the parallax movement never shows an empty edge. */
  scale?: number;
  blurTone?: "dark" | "warm" | "cream";
};

/**
 * An image that drifts against the scroll.
 *
 * The movement is a transform on the inner image, so it never triggers layout,
 * and it is skipped for visitors who prefer reduced motion.
 */
export function ParallaxImage({
  src,
  alt,
  className,
  strength = 0.16,
  sizes = "100vw",
  priority = false,
  scale = 1.18,
  blurTone = "dark",
}: ParallaxImageProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = element.getBoundingClientRect();
      const viewport = window.innerHeight || 1;
      const centre = rect.top + rect.height / 2;
      const offset = (centre - viewport / 2) / viewport;
      element.style.setProperty("--parallax", `${(-offset * strength * 100).toFixed(2)}px`);
      element.style.setProperty("--parallax-scale", String(scale));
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
  }, [strength, scale]);

  return (
    <div ref={ref} className={["parallax-frame", className].filter(Boolean).join(" ")} style={{ "--parallax": "0px" } as CSSProperties}>
      <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="parallax-image" {...imageBlurProps(blurTone)} />
    </div>
  );
}
