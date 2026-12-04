"use client";

import { useRef } from "react";
import type { CSSProperties, ReactNode } from "react";
import { useInView } from "@/lib/motion/use-in-view";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";

type ImageMaskProps = {
  children: ReactNode;
  className?: string;
  /** Delay in seconds before the mask opens. */
  delay?: number;
};

/**
 * Reveals an image by opening a soft clip-path mask as it enters view.
 *
 * The IntersectionObserver watches the full-size outer span while the
 * `clip-path` animates on the inner wrapper, so Chromium never treats an
 * unrevealed box as zero-area. Immediately unclipped for reduced-motion and
 * no-JS visitors.
 */
export function ImageMask({ children, className, delay = 0 }: ImageMaskProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { threshold: 0.01, once: true, rootMargin: "0px 0px 40px 0px" });
  const reduced = useReducedMotion();

  return (
    <span
      ref={ref}
      className={["image-mask", reduced ? "is-reduced" : "", className].filter(Boolean).join(" ")}
      data-visible={reduced || inView ? "true" : "false"}
      style={{ "--mask-delay": `${delay}s` } as CSSProperties}
    >
      <span className="image-mask-clip">{children}</span>
    </span>
  );
}
