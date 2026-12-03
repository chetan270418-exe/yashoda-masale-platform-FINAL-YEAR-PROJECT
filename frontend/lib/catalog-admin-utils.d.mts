import type { Category, PriceHistoryItem, Product, Variant } from "@/lib/types";

export declare const PRICE_TIERS: readonly ["MRP", "DEALER", "DISTRIBUTOR"];

export type MoneyValidationResult =
  | { ok: true; value: string }
  | { ok: false; error: string };

export type ImageUrlValidationResult =
  | { ok: true; value: string | null }
  | { ok: false; error: string };

export type ProductUpdateDraft = {
  name: string;
  categoryId: string;
  description: string;
  isActive: boolean;
};

export type ProductUpdatePayload = {
  name?: string;
  category_id?: string;
  description?: string | null;
  is_active?: boolean;
};

export type VariantCreateDraft = {
  sku: string;
  packSizeG: string;
  imageUrl: string;
  isActive: boolean;
};

export type VariantCreatePayload = {
  sku: string;
  pack_size_g: number;
  image_url: string | null;
  is_active: boolean;
};

export type VariantUpdateDraft = {
  packSizeG: string;
  imageUrl: string;
  isActive: boolean;
};

export type VariantUpdatePayload = {
  pack_size_g?: number;
  image_url?: string | null;
  is_active?: boolean;
};

export type ProductCreateDraft = {
  name: string;
  categoryId: string;
  description: string;
  isActive: boolean;
  initialVariant?: VariantCreateDraft;
};

export type ProductCreatePayload = {
  name: string;
  category_id: string;
  description: string | null;
  is_active: boolean;
  variants: VariantCreatePayload[];
};

export type CatalogFilterOptions = {
  query?: string;
  categoryId?: string;
  status?: "all" | "active" | "inactive";
};

export declare function normalizeOptionalText(value: unknown): string | null;
export declare function validatePositiveMoney(value: unknown): MoneyValidationResult;
export declare function validateVariantImageUrl(value: unknown): ImageUrlValidationResult;
export declare function buildProductUpdatePayload(
  initial: Pick<Product, "name" | "category_id" | "description" | "is_active">,
  draft: ProductUpdateDraft,
): ProductUpdatePayload | null;
export declare function buildProductCreatePayload(draft: ProductCreateDraft): ProductCreatePayload;
export declare function buildVariantCreatePayload(draft: VariantCreateDraft): VariantCreatePayload;
export declare function buildVariantUpdatePayload(
  initial: Pick<Variant, "pack_size_g" | "image_url" | "is_active">,
  draft: VariantUpdateDraft,
): VariantUpdatePayload | null;
export declare function summarizeLatestTierPrices(
  history: PriceHistoryItem[] | null | undefined,
  tiers?: readonly string[],
): Record<string, string | null>;
export declare function filterCatalogProducts(
  products: Product[] | null | undefined,
  options?: CatalogFilterOptions,
): Product[];
export declare function formatProductOptionLabel(
  product: Pick<Product, "name" | "category_name" | "is_active" | "variants">,
): string;
export type { Category };
