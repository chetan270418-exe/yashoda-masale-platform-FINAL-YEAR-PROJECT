/**
 * Local illustrative spice photography used when a product variant has no
 * explicit `image_url` from the API.
 *
 * These are studio and stock photographs of spices stored in `public/images/products/`,
 * not photographs of official Yashoda Masale retail packs.
 */
export const PRODUCT_IMAGE_POOL = [
  "/images/products/product-01.jpg",
  "/images/products/product-02.jpg",
  "/images/products/product-03.jpg",
  "/images/products/product-04.jpg",
  "/images/products/product-05.jpg",
  "/images/products/product-06.jpg",
  "/images/products/product-07.jpg",
  "/images/products/product-08.jpg",
  "/images/products/product-09.jpg",
  "/images/products/product-10.jpg",
  "/images/products/product-11.jpg",
  "/images/products/product-12.jpg",
];

/**
 * Pick a deterministic illustrative spice image path for a product ID or SKU.
 *
 * @param {string} seed
 * @returns {string}
 */
export function productFallbackImage(seed) {
  const input = typeof seed === "string" ? seed : "";
  let hash = 0;
  for (let index = 0; index < input.length; index += 1) {
    hash = (hash * 31 + input.charCodeAt(index)) >>> 0;
  }
  return PRODUCT_IMAGE_POOL[hash % PRODUCT_IMAGE_POOL.length];
}
