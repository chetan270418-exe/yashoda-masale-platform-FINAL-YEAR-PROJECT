"use client";

import { useRef } from "react";
import type { CSSProperties, ComponentType, ReactNode, Ref } from "react";
import { useInView } from "@/lib/motion/use-in-view";

type RevealProps = {
  children: ReactNode;
  /** Element to render. Defaults to a div. */
  as?: "div" | "section" | "article" | "li" | "span" | "header" | "footer";
  /** Optional id, so a revealed section can still be linked to. */
  id?: string;
  /** Delay in seconds before the reveal plays. */
  delay?: number;
  /** Distance in pixels the content travels on reveal. */
  y?: number;
  className?: string;
  style?: CSSProperties;
};

type RevealElement = ComponentType<{
  className?: string;
  style?: CSSProperties;
  id?: string;
  ref?: Ref<HTMLElement>;
  children?: ReactNode;
}>;

/**
 * Reveals its children once they scroll into view.
 *
 * The movement is transform + opacity only, so it never triggers layout and
 * stays smooth on a mid-range laptop. `prefers-reduced-motion` removes the
 * movement in CSS and the content is still present in the DOM for search
 * engines and screen readers.
 */
export function Reveal({ children, as, id, delay = 0, y = 26, className, style }: RevealProps) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref);
  const Tag = (as ?? "div") as unknown as RevealElement;

  return (
    <Tag
      ref={ref}
      id={id}
      className={["reveal", className].filter(Boolean).join(" ")}
      data-visible={inView ? "true" : "false"}
      style={{ ...style, "--reveal-delay": `${delay}s`, "--reveal-y": `${y}px` } as CSSProperties}
    >
      {children}
    </Tag>
  );
}
