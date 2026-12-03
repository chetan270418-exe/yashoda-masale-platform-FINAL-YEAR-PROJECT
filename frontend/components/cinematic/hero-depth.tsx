"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { imageBlurProps } from "@/lib/image-blur.mjs";

type HeroDepthProps = {
  image: string;
  alt: string;
};

/**
 * Hero backdrop with cursor-responsive depth.
 *
 * The parallax is a transform on the image layer only, so it never triggers
 * layout. It is skipped for coarse pointers and for visitors who prefer
 * reduced motion.
 */
export function HeroDepth({ image, alt }: HeroDepthProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(pointer: coarse)").matches) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    const tick = () => {
      frame = 0;
      currentX += (targetX - currentX) * 0.07;
      currentY += (targetY - currentY) * 0.07;
      element.style.setProperty("--hero-x", `${currentX.toFixed(2)}px`);
      element.style.setProperty("--hero-y", `${currentY.toFixed(2)}px`);
      if (Math.abs(targetX - currentX) > 0.05 || Math.abs(targetY - currentY) > 0.05) {
        frame = window.requestAnimationFrame(tick);
      }
    };

    const onMove = (event: PointerEvent) => {
      const width = window.innerWidth || 1;
      const height = window.innerHeight || 1;
      targetX = ((event.clientX / width) - 0.5) * -22;
      targetY = ((event.clientY / height) - 0.5) * -16;
      if (!frame) frame = window.requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <div className="hero-backdrop" ref={ref}>
      <Image src={image} alt={alt} fill priority sizes="100vw" className="hero-image" {...imageBlurProps("dark")} />
    </div>
  );
}
