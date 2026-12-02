"use client";

import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";
import { BrandLogo } from "@/components/brand/logo";

const SEEN_KEY = "yashoda.loader.seen";

/**
 * Opening loader.
 *
 * The spice particles gather into the Yashoda seal, the wordmark resolves and
 * a powder wipe reveals the page. It plays only on the first visit of a
 * session, it never blocks the page for server-rendered visitors, and it is
 * skipped entirely when the visitor prefers reduced motion.
 */
export function SiteLoader() {
  const reduced = useReducedMotion();
  const [state, setState] = useState<"idle" | "playing" | "done">("idle");

  useEffect(() => {
    if (reduced) return;
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(SEEN_KEY) === "1";
    } catch {
      seen = false;
    }
    if (seen) {
      setState("done");
      return;
    }
    setState("playing");
    try {
      window.sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* storage can be unavailable in private mode; the loader still plays */
    }
    const timer = window.setTimeout(() => setState("done"), 1900);
    return () => window.clearTimeout(timer);
  }, [reduced]);

  useEffect(() => {
    if (state !== "playing" || typeof document === "undefined") return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [state]);

  if (state !== "playing") return null;

  return (
    <div className="loader" role="status" aria-label="Loading Yashoda Masale">
      <div className="loader-stage">
        <span className="loader-particle" style={{ "--x": "12%", "--y": "28%", "--d": "0s" } as CSSProperties} />
        <span className="loader-particle" style={{ "--x": "22%", "--y": "72%", "--d": ".12s" } as CSSProperties} />
        <span className="loader-particle" style={{ "--x": "35%", "--y": "18%", "--d": ".24s" } as CSSProperties} />
        <span className="loader-particle" style={{ "--x": "78%", "--y": "32%", "--d": ".36s" } as CSSProperties} />
        <span className="loader-particle" style={{ "--x": "88%", "--y": "68%", "--d": ".48s" } as CSSProperties} />
        <span className="loader-particle" style={{ "--x": "66%", "--y": "84%", "--d": ".6s" } as CSSProperties} />
        <span className="loader-seal">
          <BrandLogo variant="full" alt=""/>
        </span>
        <span className="loader-wordmark">YASHODA MASALE</span>
        <span className="loader-sub">SPICECHAIN</span>
      </div>
      <span className="loader-wipe" aria-hidden="true" />
    </div>
  );
}
