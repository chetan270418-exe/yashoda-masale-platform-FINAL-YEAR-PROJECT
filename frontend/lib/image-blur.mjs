/**
 * Lightweight inline SVG blur placeholders for `next/image`.
 *
 * Every storefront `Image` that renders a string path or API `image_url` uses
 * `placeholder="blur"` with a warm spice-toned `blurDataURL` so cards never
 * flash blank white boxes while loading.
 */

function encodeSvgDataUrl(svg) {
  const bytes = typeof Buffer !== "undefined"
    ? Buffer.from(svg, "utf8").toString("base64")
    : btoa(svg);
  return `data:image/svg+xml;base64,${bytes}`;
}

export const DARK_SPICE_BLUR = encodeSvgDataUrl(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 10"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1d140f"/><stop offset="55%" stop-color="#3a2015"/><stop offset="100%" stop-color="#542215"/></linearGradient></defs><rect width="16" height="10" fill="url(#g)"/></svg>',
);

export const WARM_SPICE_BLUR = encodeSvgDataUrl(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 12"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#472817"/><stop offset="55%" stop-color="#7a2e1d"/><stop offset="100%" stop-color="#b85b28"/></linearGradient></defs><rect width="16" height="12" fill="url(#g)"/></svg>',
);

export const CREAM_SPICE_BLUR = encodeSvgDataUrl(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 18"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f5ece0"/><stop offset="55%" stop-color="#e5d4be"/><stop offset="100%" stop-color="#cbb08d"/></linearGradient></defs><rect width="16" height="18" fill="url(#g)"/></svg>',
);

/**
 * Return `next/image` blur placeholder props for the requested backdrop tone.
 *
 * @param {"dark" | "warm" | "cream"} [tone]
 * @returns {{ placeholder: "blur"; blurDataURL: string }}
 */
export function imageBlurProps(tone = "warm") {
  const blurDataURL = tone === "dark"
    ? DARK_SPICE_BLUR
    : tone === "cream"
      ? CREAM_SPICE_BLUR
      : WARM_SPICE_BLUR;
  return { placeholder: "blur", blurDataURL };
}
