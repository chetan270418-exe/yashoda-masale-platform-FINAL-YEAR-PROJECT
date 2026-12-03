export const CATEGORY_IMAGES: Record<string, string> = {
  "Blended Masalas": "/images/categories/category-blended.jpg",
  "Masala Blends": "/images/categories/category-masala-blends.jpg",
  Powders: "/images/categories/category-powders.jpg",
  "Pure Spices": "/images/categories/category-pure.jpg",
  Seasonings: "/images/categories/category-seasonings.jpg",
  "Whole Spices": "/images/categories/category-whole.jpg",
};

export const CATEGORY_ALT: Record<string, string> = {
  "Blended Masalas": "Bowls of ground masala blends",
  "Masala Blends": "Granite mortar and pestle with freshly crushed masala spices",
  Powders: "Brass bowls of turmeric, chilli and coriander powders",
  "Pure Spices": "Ground pure spice mound in a terracotta bowl",
  Seasonings: "Whole and toasted seasoning spices on dark slate",
  "Whole Spices": "Cinnamon, star anise and cloves on a dark surface",
};

const FALLBACK_IMAGES = [
  "/images/categories/category-blended.jpg",
  "/images/categories/category-masala-blends.jpg",
  "/images/categories/category-powders.jpg",
  "/images/categories/category-pure.jpg",
  "/images/categories/category-seasonings.jpg",
  "/images/categories/category-whole.jpg",
];

export function getCategoryMedia(name: string, index = 0): { image: string; alt: string } {
  return {
    image: CATEGORY_IMAGES[name] ?? FALLBACK_IMAGES[index % FALLBACK_IMAGES.length],
    alt: CATEGORY_ALT[name] ?? "A spread of spices",
  };
}
