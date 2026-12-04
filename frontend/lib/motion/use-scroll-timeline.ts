"use client";

import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { resolvePhase, scrollThroughProgress } from "@/lib/motion/progress.mjs";

type TimelineState = {
  /** 0..1 progress of the element through the viewport. */
  progress: number;
  /** Index of the phase the timeline is currently in. */
  phase: number;
  /** 1 when scrolling down, -1 when scrolling up, 0 when idle. */
  direction: number;
};

type TimelineOptions = {
  /** Number of equal-length phases. Defaults to 1 (no phases). */
  phases?: number;
  /** Disable scroll observation (e.g., for reduced-motion fallback layouts). */
  disabled?: boolean;
  /** Called on every animation frame with the latest timeline state. */
  onUpdate?: (state: TimelineState) => void;
};

/**
 * Scroll timeline for a tall element with a sticky stage.
 *
 * The progress is written to the element as the `--scroll-progress` custom
 * property so the animation itself never depends on a React re-render, and it
 * is also reported through `onUpdate` for the few places that need state
 * (the chapter label changes only six times across the whole sequence).
 *
 * Because the progress is derived from the scroll offset, scrolling upwards
 * replays the sequence in reverse for free.
 */
export function useScrollTimeline<T extends HTMLElement>(
  ref: RefObject<T | null>,
  options: TimelineOptions = {},
): { phase: number } {
  const phases = Math.max(1, options.phases ?? 1);
  const disabled = Boolean(options.disabled);
  const onUpdate = options.onUpdate;
  const onUpdateRef = useRef(onUpdate);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof window === "undefined") return;
    if (disabled) {
      element.style.setProperty("--scroll-progress", "0");
      element.style.setProperty("--scroll-direction", "0");
      return;
    }

    let frame = 0;
    let lastPhase = -1;
    let lastScrollY = window.scrollY;

    const measure = () => {
      frame = 0;
      const rect = element.getBoundingClientRect();
      const sectionTop = rect.top + window.scrollY;
      const progress = scrollThroughProgress(
        window.scrollY,
        sectionTop,
        element.offsetHeight,
        window.innerHeight,
      );
      const { index } = resolvePhase(progress, phases);
      const scrollY = window.scrollY;
      const direction = scrollY === lastScrollY ? 0 : scrollY > lastScrollY ? 1 : -1;
      lastScrollY = scrollY;

      element.style.setProperty("--scroll-progress", progress.toFixed(4));
      element.style.setProperty("--scroll-direction", String(direction));

      onUpdateRef.current?.({ progress, phase: index, direction });

      if (index !== lastPhase) {
        lastPhase = index;
        setPhase(index);
      }
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [ref, phases, disabled]);

  return { phase };
}
