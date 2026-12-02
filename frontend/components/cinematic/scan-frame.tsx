"use client";

import type { CSSProperties } from "react";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";

type ScanFrameProps = {
  className?: string;
  label?: string;
};

const MODULES = [
  [1, 1, 4, 4],
  [9, 1, 4, 4],
  [1, 9, 4, 4],
  [6, 6, 3, 3],
  [10, 6, 2, 2],
  [6, 10, 2, 2],
  [11, 9, 2, 2],
  [8, 11, 3, 2],
  [2, 6, 3, 2],
  [5, 12, 2, 1],
];

/**
 * Decorative scan frame for the batch-trace lookup.
 *
 * The pattern inside the frame is decorative artwork, not a scannable code:
 * the real lookup happens through the text field next to it. The corners and
 * the light sweep are CSS only, so the component stays cheap.
 */
export function ScanFrame({ className, label = "Scan the code printed on your pack" }: ScanFrameProps) {
  const reduced = useReducedMotion();

  return (
    <div className={["scan-frame", className].filter(Boolean).join(" ")} role="img" aria-label={label}>
      <span className="scan-corner scan-corner-tl" />
      <span className="scan-corner scan-corner-tr" />
      <span className="scan-corner scan-corner-bl" />
      <span className="scan-corner scan-corner-br" />
      <span className="scan-pattern" aria-hidden="true">
        {MODULES.map(([x, y, width, height], index) => (
          <i
            key={index}
            style={{ "--x": `${x * 8.2}%`, "--y": `${y * 8.2}%`, "--w": `${width * 8.2}%`, "--h": `${height * 8.2}%` } as CSSProperties}
          />
        ))}
      </span>
      <span className={reduced ? "scan-light is-static" : "scan-light"} aria-hidden="true" />
    </div>
  );
}
