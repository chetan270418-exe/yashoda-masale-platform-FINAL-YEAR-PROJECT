"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";

type CounterProps = {
  value: number;
  label: string;
  note?: string;
  suffix?: string;
};

/**
 * A number that counts up when it scrolls into view.
 *
 * The count is driven by requestAnimationFrame and stops at the real value, so
 * the number on screen is never a fake.
 */
export function Counter({ value, label, note, suffix = "" }: CounterProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? value : 0);

  useEffect(() => {
    if (reduced) {
      setShown(value);
      return;
    }
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") {
      setShown(value);
      return;
    }
    let frame = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        const started = performance.now();
        const duration = 1100;
        const tick = (now: number) => {
          const progress = Math.min(1, (now - started) / duration);
          const eased = 1 - Math.pow(1 - progress, 3);
          setShown(Math.round(value * eased));
          if (progress < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.15 },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [value, reduced]);

  return (
    <div className="counter">
      <span className="counter-value" ref={ref}>
        {shown.toLocaleString("en-IN")}
        {suffix}
      </span>
      <span className="counter-label">{label}</span>
      {note ? <span className="counter-note">{note}</span> : null}
    </div>
  );
}

type LiveCountersProps = {
  stats: Array<{ value: number; label: string; note?: string; suffix?: string }>;
};

/**
 * Live figures from the catalogue API.
 *
 * The numbers come from the running API, and the block is labelled as demo
 * data because the catalogue is seeded with synthetic records.
 */
export function LiveCounters({ stats }: LiveCountersProps) {
  if (!stats.length) return null;
  return (
    <div className="counters" style={{ "--counter-count": stats.length } as CSSProperties}>
      {stats.map(stat => (
        <Counter key={stat.label} value={stat.value} label={stat.label} note={stat.note} suffix={stat.suffix}/>
      ))}
      <span className="demo-badge counters-badge">Demo data</span>
    </div>
  );
}
