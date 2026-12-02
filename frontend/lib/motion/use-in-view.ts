"use client";

import { useEffect, useState } from "react";
import type { RefObject } from "react";

/**
 * Reports whether an element has entered the viewport.
 *
 * Used by the reveal system. `once` keeps the reveal played so content never
 * flickers back to its hidden state when the user scrolls past it again.
 */
export function useInView(ref: RefObject<Element | null>, options: { threshold?: number; once?: boolean } = {}) {
  const { threshold = 0.15, once = true } = options;
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          setInView(true);
          if (once) observer.disconnect();
        } else if (!once) {
          setInView(false);
        }
      },
      { threshold, rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, threshold, once]);

  return inView;
}
