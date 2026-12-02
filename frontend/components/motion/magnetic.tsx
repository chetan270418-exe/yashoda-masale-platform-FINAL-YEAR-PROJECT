"use client";

import { useEffect, useRef } from "react";
import type { CSSProperties, ReactNode } from "react";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";

type MagneticProps = {
  children: ReactNode;
  /** Maximum travel in pixels at the edge of the element. */
  strength?: number;
  className?: string;
  style?: CSSProperties;
};

/**
 * Magnetic hover: the element leans towards the pointer.
 *
 * The movement is capped, written through a transform on the wrapper and it is
 * disabled for touch devices and for users who asked for reduced motion.
 */
export function Magnetic({ children, strength = 8, className, style }: MagneticProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const element = ref.current;
    if (!element || reduced) return;
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(pointer: coarse)").matches) return;

    let frame = 0;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    const tick = () => {
      frame = 0;
      currentX += (targetX - currentX) * 0.18;
      currentY += (targetY - currentY) * 0.18;
      element.style.setProperty("--magnetic-x", `${currentX.toFixed(2)}px`);
      element.style.setProperty("--magnetic-y", `${currentY.toFixed(2)}px`);
      if (Math.abs(targetX - currentX) > 0.05 || Math.abs(targetY - currentY) > 0.05) {
        frame = window.requestAnimationFrame(tick);
      }
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(tick);
    };

    const onMove = (event: PointerEvent) => {
      const rect = element.getBoundingClientRect();
      const offsetX = event.clientX - (rect.left + rect.width / 2);
      const offsetY = event.clientY - (rect.top + rect.height / 2);
      targetX = (offsetX / (rect.width / 2 || 1)) * strength;
      targetY = (offsetY / (rect.height / 2 || 1)) * strength;
      schedule();
    };

    const onLeave = () => {
      targetX = 0;
      targetY = 0;
      schedule();
    };

    element.addEventListener("pointermove", onMove);
    element.addEventListener("pointerleave", onLeave);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerleave", onLeave);
    };
  }, [reduced, strength]);

  return (
    <span
      ref={ref}
      className={["magnetic", className].filter(Boolean).join(" ")}
      style={{ ...style, "--magnetic-strength": `${strength}px` } as CSSProperties}
    >
      {children}
    </span>
  );
}
