"use client";

const MOTE_COLORS = ["#d4a52a", "#c2501f", "#e7c48b", "#7a2e1d", "#f0dcae"];

/**
 * Lightweight GPU-only spice mote arc launched from an Add button into the
 * header Bag badge (`[data-cart-target]`). Zero layout thrash, auto-skipped
 * under `prefers-reduced-motion`, and self-cleans every temporary node.
 */
export function launchSpiceBurst(sourceElement: Element | null | undefined) {
  if (typeof window === "undefined" || !sourceElement) return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  const target = document.querySelector("[data-cart-target]");
  if (!target) return;

  const from = sourceElement.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (from.width <= 0 || from.height <= 0 || to.width <= 0 || to.height <= 0) return;

  const startX = from.left + from.width / 2;
  const startY = from.top + from.height / 2;
  const endX = to.left + to.width / 2;
  const endY = to.top + to.height / 2;
  const moteCount = window.innerWidth < 640 ? 3 : 5;

  for (let i = 0; i < moteCount; i += 1) {
    const mote = document.createElement("span");
    const size = 6 + (i % 3) * 2;
    const spreadX = (i - (moteCount - 1) / 2) * 14;
    const arcLift = Math.min(-42, -(Math.abs(startY - endY) * 0.25 + 36)) - i * 8;
    const midX = startX + (endX - startX) * 0.44 + spreadX;
    const midY = Math.min(startY, endY) + arcLift;

    mote.setAttribute("aria-hidden", "true");
    mote.style.cssText = [
      "position:fixed",
      `left:${startX.toFixed(1)}px`,
      `top:${startY.toFixed(1)}px`,
      `width:${size}px`,
      `height:${size}px`,
      "border-radius:50%",
      `background:${MOTE_COLORS[i % MOTE_COLORS.length]}`,
      "box-shadow:0 2px 6px rgba(122,46,29,.28)",
      "pointer-events:none",
      "z-index:90",
      "will-change:transform,opacity",
    ].join(";");

    document.body.appendChild(mote);
    const cleanup = () => mote.remove();
    const duration = 520 + i * 55;

    if (typeof mote.animate === "function") {
      const anim = mote.animate(
        [
          { transform: "translate3d(-50%, -50%, 0) scale(0.75)", opacity: 0.95 },
          {
            transform: `translate3d(${(midX - startX).toFixed(1)}px, ${(midY - startY).toFixed(1)}px, 0) scale(1.25)`,
            opacity: 1,
            offset: 0.46,
          },
          {
            transform: `translate3d(${(endX - startX).toFixed(1)}px, ${(endY - startY).toFixed(1)}px, 0) scale(0.35)`,
            opacity: 0.05,
          },
        ],
        {
          duration,
          delay: i * 28,
          easing: "cubic-bezier(.22, 1, .36, 1)",
          fill: "forwards",
        },
      );
      anim.onfinish = cleanup;
      anim.oncancel = cleanup;
      window.setTimeout(cleanup, duration + 250);
    } else {
      cleanup();
    }
  }
}
