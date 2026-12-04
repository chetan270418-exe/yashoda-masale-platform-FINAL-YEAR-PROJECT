"use client";

import { useRef } from "react";
import type { CSSProperties, ComponentType, ReactNode, Ref } from "react";
import { useInView } from "@/lib/motion/use-in-view";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";

type LineMaskProps = {
  lines: ReactNode[];
  as?: "h1" | "h2" | "h3" | "p" | "div";
  id?: string;
  className?: string;
  stagger?: number;
};

type LineMaskElement = ComponentType<{
  ref?: Ref<HTMLElement>;
  id?: string;
  className?: string;
  "data-visible"?: string;
  children?: ReactNode;
}>;

/**
 * Line-by-line mask reveal for display headings.
 *
 * Each line stays a real selectable text node inside an overflow-clipped line
 * box and immediately rests in place when reduced motion is requested.
 */
export function LineMask({ lines, as = "h2", id, className, stagger = 0.08 }: LineMaskProps) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { threshold: 0.1, once: true });
  const reduced = useReducedMotion();
  const Tag = as as unknown as LineMaskElement;

  return (
    <Tag
      ref={ref}
      id={id}
      className={["line-mask", reduced ? "is-reduced" : "", className].filter(Boolean).join(" ")}
      data-visible={reduced || inView ? "true" : "false"}
    >
      {lines.map((line, index) => (
        <span className="line-mask-line" key={index}>
          <span
            className="line-mask-inner"
            style={{ "--line-index": index, "--line-stagger": `${stagger}s` } as CSSProperties}
          >
            {line}
          </span>
        </span>
      ))}
    </Tag>
  );
}
