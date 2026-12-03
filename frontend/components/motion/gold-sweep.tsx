"use client";

import { useRef } from "react";
import type { ComponentType, ReactNode, Ref } from "react";
import { useInView } from "@/lib/motion/use-in-view";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";

type GoldSweepProps = {
  children: ReactNode;
  as?: "em" | "span";
  className?: string;
};

type GoldSweepElement = ComponentType<{
  ref?: Ref<HTMLElement>;
  className?: string;
  "data-visible"?: string;
  children?: ReactNode;
}>;

/**
 * Sweeps a warm metallic gold highlight across a short emphasized word or
 * phrase once it enters the viewport. Falls back to static color when reduced
 * motion is preferred.
 */
export function GoldSweep({ children, as = "em", className }: GoldSweepProps) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { threshold: 0.15, once: true });
  const reduced = useReducedMotion();
  const Tag = as as unknown as GoldSweepElement;

  return (
    <Tag
      ref={ref}
      className={["gold-sweep", reduced ? "is-reduced" : "", className].filter(Boolean).join(" ")}
      data-visible={reduced || inView ? "true" : "false"}
    >
      {children}
    </Tag>
  );
}
