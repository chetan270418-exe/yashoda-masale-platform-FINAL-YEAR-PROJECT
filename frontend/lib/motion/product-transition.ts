import type { RectBox } from "@/lib/motion/progress.mjs";

type PendingTransition = {
  productId: string;
  rect: RectBox;
  createdAt: number;
  consumedAt?: number;
};

const MAX_AGE_MS = 3000;
const STRICT_MODE_GRACE_MS = 250;

let pendingTransition: PendingTransition | null = null;

/**
 * Record the clicked product card's viewport rectangle right before navigating
 * to `/products/[id]`.
 */
export function setPendingProductTransition(productId: string, element: Element | null) {
  if (!productId || !element || typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const box = element.getBoundingClientRect();
  if (box.width <= 0 || box.height <= 0) return;
  pendingTransition = {
    productId,
    rect: { left: box.left, top: box.top, width: box.width, height: box.height },
    createdAt: Date.now(),
  };
}

/**
 * Check whether an active product transition is waiting for `pathname`.
 */
export function hasPendingProductTransition(pathname: string): boolean {
  if (!pendingTransition) return false;
  const now = Date.now();
  if (now - pendingTransition.createdAt > MAX_AGE_MS) {
    pendingTransition = null;
    return false;
  }
  return pathname === `/products/${pendingTransition.productId}`;
}

/**
 * Consume the pending transition for `productId`. Keeps a short grace window
 * so React Strict Mode double-mounts still receive the source rect.
 */
export function consumePendingProductTransition(productId: string): { rect: RectBox } | null {
  if (!pendingTransition || pendingTransition.productId !== productId) return null;
  const now = Date.now();
  if (now - pendingTransition.createdAt > MAX_AGE_MS) {
    pendingTransition = null;
    return null;
  }
  if (
    pendingTransition.consumedAt !== undefined &&
    now - pendingTransition.consumedAt > STRICT_MODE_GRACE_MS
  ) {
    pendingTransition = null;
    return null;
  }
  if (pendingTransition.consumedAt === undefined) {
    pendingTransition.consumedAt = now;
    const snapshot = pendingTransition;
    window.setTimeout(() => {
      if (pendingTransition === snapshot) pendingTransition = null;
    }, STRICT_MODE_GRACE_MS + 50);
  }
  return { rect: pendingTransition.rect };
}
