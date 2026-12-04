export const PRICE_TIERS = ["MRP", "DEALER", "DISTRIBUTOR"];

export function normalizeOptionalText(value) {
  const trimmed = String(value ?? "").trim();
  return trimmed ? trimmed : null;
}

export function validatePositiveMoney(value) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) {
    return { ok: false, error: "Enter a price greater than 0." };
  }
  if (!/^\d+(?:\.\d{1,2})?$/.test(trimmed) || !/[1-9]/.test(trimmed)) {
    return {
      ok: false,
      error: "Price must be a positive number with at most 2 decimal places.",
    };
  }
  return { ok: true, value: trimmed };
}

export function validateVariantImageUrl(value) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) {
    return { ok: true, value: null };
  }
  if (/[\r\n]/.test(trimmed)) {
    return { ok: false, error: "Image URL cannot contain line breaks." };
  }
  if (trimmed.length > 500) {
    return { ok: false, error: "Image URL must be 500 characters or fewer." };
  }
  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
      return {
        ok: false,
        error: "Relative image paths must start with a single slash, like /images/...",
      };
    }
    return { ok: true, value: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if ((parsed.protocol === "http:" || parsed.protocol === "https:") && parsed.host) {
      return { ok: true, value: trimmed };
    }
  } catch {
    // Fall through to unified error message below.
  }
  return {
    ok: false,
    error: "Use a site path like /images/products/product-01.jpg or an http(s) URL.",
  };
}

export function buildProductUpdatePayload(initial, draft) {
  const patch = {};
  const nextName = String(draft.name ?? "").trim();
  const prevName = String(initial.name ?? "").trim();
  if (nextName !== prevName) {
    patch.name = nextName;
  }

  const nextCategoryId = String(draft.categoryId ?? "").trim();
  const prevCategoryId = String(initial.category_id ?? "").trim();
  if (nextCategoryId !== prevCategoryId) {
    patch.category_id = nextCategoryId;
  }

  const nextDescription = normalizeOptionalText(draft.description);
  const prevDescription = normalizeOptionalText(initial.description);
  if (nextDescription !== prevDescription) {
    patch.description = nextDescription;
  }

  const nextActive = Boolean(draft.isActive);
  const prevActive = Boolean(initial.is_active);
  if (nextActive !== prevActive) {
    patch.is_active = nextActive;
  }

  return Object.keys(patch).length > 0 ? patch : null;
}

export function buildProductCreatePayload(draft) {
  const payload = {
    name: String(draft.name ?? "").trim(),
    category_id: String(draft.categoryId ?? "").trim(),
    description: normalizeOptionalText(draft.description),
    is_active: Boolean(draft.isActive),
    variants: [],
  };

  if (draft.initialVariant && String(draft.initialVariant.sku ?? "").trim()) {
    payload.variants.push(buildVariantCreatePayload(draft.initialVariant));
  }
  return payload;
}

export function buildVariantCreatePayload(draft) {
  const parsedPack = Number.parseInt(String(draft.packSizeG ?? "").trim(), 10);
  const imageCheck = validateVariantImageUrl(draft.imageUrl);
  return {
    sku: String(draft.sku ?? "").trim(),
    pack_size_g: Number.isFinite(parsedPack) ? parsedPack : 0,
    image_url: imageCheck.ok ? imageCheck.value : String(draft.imageUrl ?? "").trim() || null,
    is_active: Boolean(draft.isActive),
  };
}

export function buildVariantUpdatePayload(initial, draft) {
  const patch = {};
  const parsedPack = Number.parseInt(String(draft.packSizeG ?? "").trim(), 10);
  if (Number.isFinite(parsedPack) && parsedPack !== initial.pack_size_g) {
    patch.pack_size_g = parsedPack;
  }

  const imageCheck = validateVariantImageUrl(draft.imageUrl);
  const nextImage = imageCheck.ok ? imageCheck.value : normalizeOptionalText(draft.imageUrl);
  const prevImage = normalizeOptionalText(initial.image_url);
  if (nextImage !== prevImage) {
    patch.image_url = nextImage;
  }

  const nextActive = Boolean(draft.isActive);
  if (nextActive !== Boolean(initial.is_active)) {
    patch.is_active = nextActive;
  }

  return Object.keys(patch).length > 0 ? patch : null;
}

export function summarizeLatestTierPrices(history, tiers = PRICE_TIERS) {
  const summary = {};
  for (const tier of tiers) {
    summary[tier] = null;
  }
  if (!Array.isArray(history) || history.length === 0) {
    return summary;
  }

  // History arrives newest-first; keep backend ordering for ties on identical valid_from timestamps.
  const ordered = [...history].sort((a, b) => {
    const aTime = Date.parse(a?.valid_from ?? "") || 0;
    const bTime = Date.parse(b?.valid_from ?? "") || 0;
    return bTime - aTime;
  });

  for (const entry of ordered) {
    const tierName = String(entry?.price_list_name ?? "").toUpperCase();
    if (tierName in summary && summary[tierName] === null && entry?.price !== undefined && entry?.price !== null) {
      summary[tierName] = String(entry.price);
    }
  }
  return summary;
}

export function filterCatalogProducts(products, options = {}) {
  const query = String(options.query ?? "").trim().toLowerCase();
  const categoryId = String(options.categoryId ?? "").trim();
  const status = String(options.status ?? "all");

  return (products || []).filter(product => {
    if (status === "active" && !product.is_active) return false;
    if (status === "inactive" && product.is_active) return false;
    if (categoryId && product.category_id !== categoryId) return false;
    if (!query) return true;

    const haystacks = [
      product.name,
      product.category_name || "",
      product.description || "",
      ...(product.variants || []).map(variant => variant.sku),
    ];
    return haystacks.some(text => text.toLowerCase().includes(query));
  });
}

export function formatProductOptionLabel(product) {
  const skus = (product.variants || []).map(variant => variant.sku).filter(Boolean);
  const skuHint = skus.length ? skus.slice(0, 2).join(", ") : "No SKUs";
  const categoryHint = product.category_name || "Uncategorized";
  const inactiveTag = product.is_active ? "" : " [Inactive]";
  return `${product.name}${inactiveTag} · ${categoryHint} (${skuHint})`;
}
