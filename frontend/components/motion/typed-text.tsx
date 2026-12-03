"use client";

import { useEffect, useMemo, useState } from "react";
import { tokenizeWords, typedWordCount } from "@/lib/motion/progress.mjs";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";

type TypedTextProps = {
  text: string;
  animate?: boolean;
  className?: string;
};

/**
 * Reveals an AI assistant response word by word when it arrives.
 *
 * Falls back immediately to the complete string when `animate` is false or when
 * the visitor requests reduced motion.
 */
export function TypedText({ text, animate = true, className }: TypedTextProps) {
  const reduced = useReducedMotion();
  const tokens = useMemo(() => tokenizeWords(text), [text]);
  const wordPositions = useMemo(() => {
    const positions: number[] = [];
    tokens.forEach((token, idx) => {
      if (!/^\s+$/.test(token)) positions.push(idx);
    });
    return positions;
  }, [tokens]);

  const totalWords = wordPositions.length;
  const shouldAnimate = animate && !reduced && totalWords > 1;
  const [shownWords, setShownWords] = useState(shouldAnimate ? 1 : totalWords);

  useEffect(() => {
    if (!shouldAnimate) {
      setShownWords(totalWords);
      return;
    }

    let frame = 0;
    const started = performance.now();
    setShownWords(1);

    const tick = (now: number) => {
      const next = typedWordCount(now - started, totalWords);
      setShownWords(next);
      if (next < totalWords) {
        frame = window.requestAnimationFrame(tick);
      }
    };

    frame = window.requestAnimationFrame(tick);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [shouldAnimate, totalWords, text]);

  if (!shouldAnimate || shownWords >= totalWords) {
    return <p className={className}>{text}</p>;
  }

  const endTokenIndex = wordPositions[Math.max(0, shownWords - 1)] + 1;
  const visible = tokens.slice(0, endTokenIndex).join("");

  return (
    <p className={className}>
      {visible}
      <span className="typed-caret" aria-hidden="true" />
    </p>
  );
}
