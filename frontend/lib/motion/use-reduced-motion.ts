"use client";

import { useEffect, useState } from "react";

/**
 * Tracks the user's reduced-motion preference.
 *
 * Every animated surface in the frontend reads this hook so that a single
 * system preference disables choreography everywhere (spec-pack/rules.md
 * section 7 and the accessibility checklist in the design skills).
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return reduced;
}
