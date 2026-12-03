"use client";

import { useEffect, useMemo, useRef } from "react";
import type { ComponentType, ReactNode, Ref } from "react";
import {
  scrollHighlightProgress,
  tokenizeWords,
  wordHighlightOpacity,
} from "@/lib/motion/progress.mjs";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";

type ScrollHighlightProps = {
  text: string;
  as?: "p" | "div" | "span";
  className?: string;
  minOpacity?: number;
};

type ScrollHighlightElement = ComponentType<{
  ref?: Ref<HTMLElement>;
  className?: string;
  children?: ReactNode;
}>;

/**
 * Paragraph whose words light up progressively as the visitor scrolls.
 *
 * Updates word opacities directly on DOM refs inside `requestAnimationFrame`
 * so scrolling never triggers React re-renders. Renders at full opacity when
 * reduced motion is active or when JavaScript is unavailable.
 */
export function ScrollHighlight({
  text,
  as = "p",
  className,
  minOpacity = 0.58,
}: ScrollHighlightProps) {
  const containerRef = useRef<HTMLElement>(null);
  const wordRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const reduced = useReducedMotion();
  const tokens = useMemo(() => tokenizeWords(text), [text]);
  const totalWords = useMemo(
    () => tokens.filter(token => !/^\s+$/.test(token)).length,
    [tokens],
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof window === "undefined") return;

    if (reduced) {
      for (const node of wordRefs.current) {
        if (node) node.style.opacity = "1";
      }
      return;
    }

    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = container.getBoundingClientRect();
      const progress = scrollHighlightProgress(rect.top, rect.height, window.innerHeight);
      for (let index = 0; index < totalWords; index += 1) {
        const node = wordRefs.current[index];
        if (!node) continue;
        node.style.opacity = wordHighlightOpacity(index, totalWords, progress, minOpacity).toFixed(3);
      }
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [reduced, totalWords, minOpacity]);

  const Tag = as as unknown as ScrollHighlightElement;
  let wordIndex = 0;

  return (
    <Tag
      ref={containerRef}
      className={["scroll-highlight", reduced ? "is-reduced" : "", className].filter(Boolean).join(" ")}
    >
      {tokens.map((token, index) => {
        if (/^\s+$/.test(token)) return token;
        const current = wordIndex;
        wordIndex += 1;
        return (
          <span
            key={`${index}-${current}`}
            ref={node => { wordRefs.current[current] = node; }}
            className="scroll-word"
          >
            {token}
          </span>
        );
      })}
    </Tag>
  );
}
