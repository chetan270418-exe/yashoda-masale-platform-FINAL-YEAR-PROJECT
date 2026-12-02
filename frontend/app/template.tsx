"use client";

import type { ReactNode } from "react";

/**
 * Route transition shell.
 *
 * Next.js remounts `template.tsx` on every navigation, which gives a reliable
 * place to play a short spice-powder wipe between pages. The wipe is fixed,
 * ignores pointer events and never delays the incoming content.
 */
export default function Template({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <span className="route-wipe" aria-hidden="true" />
    </>
  );
}
