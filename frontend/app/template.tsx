"use client";

import { useLayoutEffect, useState } from "react";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { hasPendingProductTransition } from "@/lib/motion/product-transition";

/**
 * Route transition shell.
 *
 * Next.js remounts `template.tsx` on every navigation, which gives a reliable
 * place to play a short spice-powder wipe between pages. When transitioning
 * from a product card into its detail page, the curtain steps aside so the
 * shared product image can grow smoothly into place instead.
 */
export default function Template({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [showWipe, setShowWipe] = useState(false);

  useLayoutEffect(() => {
    if (pathname && hasPendingProductTransition(pathname)) {
      setShowWipe(false);
      return;
    }
    setShowWipe(true);
  }, [pathname]);

  return (
    <>
      {children}
      {showWipe ? <span className="route-wipe" aria-hidden="true" /> : null}
    </>
  );
}
