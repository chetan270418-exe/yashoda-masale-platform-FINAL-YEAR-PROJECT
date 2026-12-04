"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink, PackagePlus, Plus, RefreshCw, RotateCcw, Save, Search, Tag } from "lucide-react";
import { apiRequest, formatINR, prettyDate } from "@/lib/api";
import type { Category, PriceHistoryItem, Product, Variant } from "@/lib/types";
import { PRODUCT_IMAGE_POOL, productFallbackImage } from "@/lib/product-images.mjs";
import {
  PRICE_TIERS,
  buildProductCreatePayload,
  buildProductUpdatePayload,
  buildVariantCreatePayload,
  buildVariantUpdatePayload,
  filterCatalogProducts,
  summarizeLatestTierPrices,
  validatePositiveMoney,
  validateVariantImageUrl,
} from "@/lib/catalog-admin-utils.mjs";
import { EmptyState, ErrorState, LoadingState } from "@/components/api-feedback";
import { useApi } from "@/components/portal/use-api";

const TIER_LABELS: Record<string, string> = {
  MRP: "Consumer MRP",
  DEALER: "Dealer price",
  DISTRIBUTOR: "Distributor price",
};

function VariantImageField({
  inputId,
  value,
  fallbackSeed,
  disabled,
  onChange,
}: {
  inputId: string;
  value: string;
  fallbackSeed: string;
  disabled: boolean;
  onChange: (nextValue: string) => void;
}) {
  const trimmed = value.trim();
  const previewSrc = trimmed || productFallbackImage(fallbackSeed);
  const externalWarning = /^https?:\/\//i.test(trimmed);

  return (
    <div className="field field-wide">
      <div className="catalog-image-head">
        <label htmlFor={inputId}>Pack photo path or URL (optional)</label>
        {trimmed && (
          <button
            type="button"
            className="text-action"
            disabled={disabled}
            onClick={() => onChange("")}
          >
            Clear image
          </button>
        )}
      </div>
      <div className="catalog-image-row">
        <img
          src={previewSrc}
          alt="Variant pack preview"
          className="catalog-thumb-preview"
        />
        <div className="catalog-image-input-wrap">
          <input
            id={inputId}
            maxLength={500}
            value={value}
            disabled={disabled}
            placeholder="/images/products/product-01.jpg"
            onChange={event => onChange(event.target.value)}
          />
          <small className="field-help">
            Pick a studio photo below or enter a path starting with <code>/</code>. Leave blank to use the default spice photo.
          </small>
          {externalWarning && (
            <small className="catalog-warn-note">
              External http(s) URLs require matching Next.js image remotePatterns; local <code>/images/...</code> paths render everywhere on the storefront.
            </small>
          )}
        </div>
      </div>
      <div className="catalog-swatch-grid" role="group" aria-label="Studio spice photos">
        {PRODUCT_IMAGE_POOL.map((assetPath, index) => {
          const active = trimmed === assetPath;
          return (
            <button
              key={assetPath}
              type="button"
              className={`catalog-swatch ${active ? "active" : ""}`}
              aria-pressed={active}
              title={assetPath}
              disabled={disabled}
              onClick={() => onChange(assetPath)}
            >
              <img src={assetPath} alt={`Studio pack preset ${index + 1}`} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ProductEditorCard({
  product,
  categories,
  busy,
  onSave,
}: {
  product: Product;
  categories: Category[];
  busy: boolean;
  onSave: (productId: string, payload: Record<string, unknown>, label: string) => Promise<boolean>;
}) {
  const [name, setName] = useState(product.name);
  const [categoryId, setCategoryId] = useState(product.category_id);
  const [description, setDescription] = useState(product.description ?? "");
  const [isActive, setIsActive] = useState(product.is_active);
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    setName(product.name);
    setCategoryId(product.category_id);
    setDescription(product.description ?? "");
    setIsActive(product.is_active);
    setLocalError("");
  }, [product.id, product.name, product.category_id, product.description, product.is_active]);

  const pendingPatch = buildProductUpdatePayload(product, {
    name,
    categoryId,
    description,
    isActive,
  });

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError("");
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setLocalError("Product name must be at least 2 characters.");
      return;
    }
    if (!categoryId) {
      setLocalError("Select a category for this product.");
      return;
    }
    if (!pendingPatch) {
      return;
    }
    await onSave(product.id, pendingPatch, trimmedName);
  }

  function handleReset() {
    setName(product.name);
    setCategoryId(product.category_id);
    setDescription(product.description ?? "");
    setIsActive(product.is_active);
    setLocalError("");
  }

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">Selected product</span>
          <h2>{product.name}</h2>
          <p>
            Record ID <code>{product.id}</code> · {pendingPatch ? "Unsaved changes" : "In sync with API"}
          </p>
        </div>
        <div className="inline-actions">
          <span className={`chip ${product.is_active ? "chip-success" : "chip-danger"}`}>
            {product.is_active ? "Active" : "Inactive"}
          </span>
          {product.is_active && (
            <Link className="button button-outline button-small" href={`/products/${product.id}`}>
              View on storefront <ExternalLink size={14} />
            </Link>
          )}
        </div>
      </div>

      {localError && (
        <div className="form-error" role="alert">
          {localError}
        </div>
      )}

      <form className="form-grid" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="edit-product-name">Product name</label>
          <input
            id="edit-product-name"
            required
            minLength={2}
            maxLength={200}
            disabled={busy}
            value={name}
            onChange={event => setName(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="edit-product-category">Category</label>
          <select
            id="edit-product-category"
            required
            disabled={busy}
            value={categoryId}
            onChange={event => setCategoryId(event.target.value)}
          >
            <option value="">Choose a category</option>
            {categories.map(category => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field field-wide">
          <label htmlFor="edit-product-description">Description (optional)</label>
          <textarea
            id="edit-product-description"
            maxLength={1000}
            disabled={busy}
            placeholder="Describe spice notes, origin, or pack usage. Leave blank to clear."
            value={description}
            onChange={event => setDescription(event.target.value)}
          />
        </div>
        <div className="field-wide">
          <label className="catalog-check" htmlFor="edit-product-active">
            <input
              id="edit-product-active"
              type="checkbox"
              disabled={busy}
              checked={isActive}
              onChange={event => setIsActive(event.target.checked)}
            />
            <span>Active on storefront and order forms</span>
          </label>
        </div>
        <div className="field-wide inline-actions">
          <button className="button button-dark" disabled={busy || !pendingPatch}>
            <Save size={15} /> {busy ? "Saving…" : "Save product changes"}
          </button>
          <button
            type="button"
            className="button button-outline button-small"
            disabled={busy || !pendingPatch}
            onClick={handleReset}
          >
            <RotateCcw size={14} /> Reset
          </button>
        </div>
      </form>
    </section>
  );
}

function VariantRowCard({
  variant,
  busy,
  selectedForPricing,
  onSelectPricing,
  onSaveVariant,
}: {
  variant: Variant;
  busy: boolean;
  selectedForPricing: boolean;
  onSelectPricing: () => void;
  onSaveVariant: (variantId: string, sku: string, payload: Record<string, unknown>) => Promise<boolean>;
}) {
  const [packSizeG, setPackSizeG] = useState(String(variant.pack_size_g));
  const [imageUrl, setImageUrl] = useState(variant.image_url ?? "");
  const [isActive, setIsActive] = useState(variant.is_active);
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    setPackSizeG(String(variant.pack_size_g));
    setImageUrl(variant.image_url ?? "");
    setIsActive(variant.is_active);
    setLocalError("");
  }, [variant.id, variant.pack_size_g, variant.image_url, variant.is_active]);

  const pendingPatch = buildVariantUpdatePayload(variant, {
    packSizeG,
    imageUrl,
    isActive,
  });

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError("");
    const parsedPack = Number.parseInt(packSizeG.trim(), 10);
    if (!Number.isFinite(parsedPack) || parsedPack < 1) {
      setLocalError("Pack size must be a positive whole number in grams.");
      return;
    }
    const imageCheck = validateVariantImageUrl(imageUrl);
    if (!imageCheck.ok) {
      setLocalError(imageCheck.error);
      return;
    }
    if (!pendingPatch) {
      return;
    }
    await onSaveVariant(variant.id, variant.sku, pendingPatch);
  }

  return (
    <form className={`catalog-variant-card ${selectedForPricing ? "selected" : ""}`} onSubmit={handleSubmit}>
      <div className="catalog-variant-head">
        <div>
          <strong>{variant.sku}</strong>
          <small className="table-subline">
            Current MRP: {variant.price !== null && variant.price !== undefined ? formatINR(variant.price) : "Not set"}
          </small>
        </div>
        <div className="inline-actions">
          <span className={`chip ${variant.is_active ? "chip-success" : "chip-danger"}`}>
            {variant.is_active ? "Active" : "Inactive"}
          </span>
          <button
            type="button"
            className={`button button-small ${selectedForPricing ? "button-dark" : "button-outline"}`}
            onClick={onSelectPricing}
          >
            {selectedForPricing ? "Editing prices" : "Edit prices"}
          </button>
        </div>
      </div>

      {localError && (
        <div className="form-error" role="alert">
          {localError}
        </div>
      )}

      <div className="form-grid">
        <div className="field">
          <label htmlFor={`variant-pack-${variant.id}`}>Pack weight (g)</label>
          <input
            id={`variant-pack-${variant.id}`}
            type="number"
            min={1}
            step={1}
            required
            disabled={busy}
            value={packSizeG}
            onChange={event => setPackSizeG(event.target.value)}
          />
        </div>
        <div className="field">
          <label>Status</label>
          <label className="catalog-check catalog-check-box" htmlFor={`variant-active-${variant.id}`}>
            <input
              id={`variant-active-${variant.id}`}
              type="checkbox"
              disabled={busy}
              checked={isActive}
              onChange={event => setIsActive(event.target.checked)}
            />
            <span>Variant available for sale</span>
          </label>
        </div>
        <VariantImageField
          inputId={`variant-img-${variant.id}`}
          value={imageUrl}
          fallbackSeed={variant.sku}
          disabled={busy}
          onChange={setImageUrl}
        />
        <div className="field-wide inline-actions">
          <button className="button button-dark button-small" disabled={busy || !pendingPatch}>
            <Save size={14} /> {busy ? "Saving…" : "Save variant"}
          </button>
        </div>
      </div>
    </form>
  );
}

function VariantPricingCard({
  variants,
  selectedVariantId,
  onSelectVariantId,
  busy,
  onSavePrice,
}: {
  variants: Variant[];
  selectedVariantId: string;
  onSelectVariantId: (variantId: string) => void;
  busy: boolean;
  onSavePrice: (variantId: string, sku: string, tier: string, price: string) => Promise<boolean>;
}) {
  const [historyRefresh, setHistoryRefresh] = useState(0);
  const [tierInputs, setTierInputs] = useState<Record<string, string>>({
    MRP: "",
    DEALER: "",
    DISTRIBUTOR: "",
  });
  const [priceError, setPriceError] = useState("");

  const activeVariant = variants.find(item => item.id === selectedVariantId) || variants[0] || null;
  const history = useApi<PriceHistoryItem[]>(
    activeVariant ? `/products/variants/${activeVariant.id}/prices/history` : "",
    historyRefresh,
  );

  const latestPrices = useMemo(() => summarizeLatestTierPrices(history.data), [history.data]);

  useEffect(() => {
    setTierInputs({
      MRP: latestPrices.MRP ?? "",
      DEALER: latestPrices.DEALER ?? "",
      DISTRIBUTOR: latestPrices.DISTRIBUTOR ?? "",
    });
    setPriceError("");
  }, [activeVariant?.id, latestPrices.MRP, latestPrices.DEALER, latestPrices.DISTRIBUTOR]);

  if (!activeVariant) {
    return (
      <section className="panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Role tier pricing</span>
            <h3>Variant prices</h3>
          </div>
        </div>
        <EmptyState
          title="No variants on this product yet."
          detail="Add a packaging SKU above before setting MRP, Dealer, or Distributor prices."
        />
      </section>
    );
  }

  async function submitTier(event: React.FormEvent<HTMLFormElement>, tier: string) {
    event.preventDefault();
    if (!activeVariant) return;
    setPriceError("");
    const check = validatePositiveMoney(tierInputs[tier]);
    if (!check.ok) {
      setPriceError(`${TIER_LABELS[tier] || tier}: ${check.error}`);
      return;
    }
    const saved = await onSavePrice(activeVariant.id, activeVariant.sku, tier, check.value);
    if (saved) {
      setHistoryRefresh(value => value + 1);
    }
  }

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">Role tier pricing (B8 & B9)</span>
          <h3>Pricing for {activeVariant.sku}</h3>
          <p>Updates append a new effective-dated price row so past order snapshots remain unchanged.</p>
        </div>
        {variants.length > 1 && (
          <label className="catalog-variant-select">
            <span>Variant</span>
            <select
              value={activeVariant.id}
              onChange={event => onSelectVariantId(event.target.value)}
            >
              {variants.map(item => (
                <option key={item.id} value={item.id}>
                  {item.sku} ({item.pack_size_g} g)
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {history.loading ? (
        <LoadingState variant="rows" rows={3} label="Loading tier prices and history" />
      ) : history.error ? (
        <ErrorState message={history.error} />
      ) : (
        <div className="panel-stack">
          {priceError && (
            <div className="form-error" role="alert">
              {priceError}
            </div>
          )}
          <div className="catalog-tier-grid">
            {PRICE_TIERS.map(tier => {
              const current = latestPrices[tier];
              return (
                <form
                  key={tier}
                  className="catalog-tier-card"
                  onSubmit={event => submitTier(event, tier)}
                >
                  <div className="catalog-tier-head">
                    <span className="eyebrow">{tier}</span>
                    <strong>{current ? formatINR(current) : "Not set"}</strong>
                  </div>
                  <label htmlFor={`tier-price-${tier}`}>
                    {TIER_LABELS[tier] || tier} (INR)
                  </label>
                  <div className="catalog-tier-input-row">
                    <input
                      id={`tier-price-${tier}`}
                      type="text"
                      inputMode="decimal"
                      required
                      disabled={busy}
                      placeholder="0.00"
                      value={tierInputs[tier] ?? ""}
                      onChange={event =>
                        setTierInputs(prev => ({ ...prev, [tier]: event.target.value }))
                      }
                    />
                    <button
                      type="submit"
                      className="button button-dark button-small"
                      disabled={busy}
                    >
                      Save
                    </button>
                  </div>
                </form>
              );
            })}
          </div>

          <div className="resource-list">
            <h3>Price history ({activeVariant.sku})</h3>
            {history.data && history.data.length > 0 ? (
              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Tier</th>
                      <th>Price</th>
                      <th>Effective from</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.data.slice(0, 12).map(item => (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.price_list_name}</strong>
                        </td>
                        <td>{formatINR(item.price)}</td>
                        <td>{prettyDate(item.valid_from)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="form-note">
                No historical price entries recorded for this variant yet. Set MRP, Dealer, and Distributor prices above.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export function CatalogAdminPanel() {
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const productsApi = useApi<Product[]>("/products?include_inactive=true", refresh);
  const categoriesApi = useApi<Category[]>("/categories", refresh);

  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategoryId, setFilterCategoryId] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  const [selectedProductId, setSelectedProductId] = useState("");
  const [selectedVariantId, setSelectedVariantId] = useState("");

  const [showCreateProduct, setShowCreateProduct] = useState(false);
  const [showCreateCategory, setShowCreateCategory] = useState(false);
  const [showAddVariant, setShowAddVariant] = useState(false);

  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDescription, setNewCategoryDescription] = useState("");

  const [newProductName, setNewProductName] = useState("");
  const [newProductCategoryId, setNewProductCategoryId] = useState("");
  const [newProductDescription, setNewProductDescription] = useState("");
  const [newProductActive, setNewProductActive] = useState(true);
  const [newProductSku, setNewProductSku] = useState("");
  const [newProductPackSize, setNewProductPackSize] = useState("100");
  const [newProductImageUrl, setNewProductImageUrl] = useState("");

  const [addVariantSku, setAddVariantSku] = useState("");
  const [addVariantPackSize, setAddVariantPackSize] = useState("250");
  const [addVariantImageUrl, setAddVariantImageUrl] = useState("");
  const [addVariantActive, setAddVariantActive] = useState(true);

  const products = productsApi.data || [];
  const categories = categoriesApi.data || [];

  const filteredProducts = useMemo(
    () =>
      filterCatalogProducts(products, {
        query: searchQuery,
        categoryId: filterCategoryId,
        status: statusFilter,
      }),
    [products, searchQuery, filterCategoryId, statusFilter],
  );

  useEffect(() => {
    if (!filteredProducts.length) return;
    if (!filteredProducts.some(item => item.id === selectedProductId)) {
      setSelectedProductId(filteredProducts[0].id);
    }
  }, [filteredProducts, selectedProductId]);

  const selectedProduct = useMemo(
    () =>
      filteredProducts.find(item => item.id === selectedProductId) ||
      products.find(item => item.id === selectedProductId) ||
      null,
    [filteredProducts, products, selectedProductId],
  );

  useEffect(() => {
    if (!selectedProduct || !selectedProduct.variants.length) {
      setSelectedVariantId("");
      return;
    }
    if (!selectedProduct.variants.some(variant => variant.id === selectedVariantId)) {
      setSelectedVariantId(selectedProduct.variants[0].id);
    }
  }, [selectedProduct, selectedVariantId]);

  async function runMutation<T>(
    task: () => Promise<T>,
    onSuccessMessage: (result: T) => string,
    afterSuccess?: (result: T) => void,
  ): Promise<boolean> {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const result = await task();
      setNotice(onSuccessMessage(result));
      afterSuccess?.(result);
      setRefresh(value => value + 1);
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save catalog changes.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveProduct(productId: string, payload: Record<string, unknown>, label: string) {
    return runMutation(
      () =>
        apiRequest<Product>(`/products/${encodeURIComponent(productId)}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }),
      () => `Saved changes to "${label}".`,
    );
  }

  async function handleSaveVariant(
    variantId: string,
    sku: string,
    payload: Record<string, unknown>,
  ) {
    return runMutation(
      () =>
        apiRequest<Variant>(`/products/variants/${encodeURIComponent(variantId)}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }),
      () => `Updated variant ${sku}.`,
    );
  }

  async function handleSavePrice(variantId: string, sku: string, tier: string, price: string) {
    return runMutation(
      () =>
        apiRequest<{ status: string; message: string }>(
          `/products/variants/${encodeURIComponent(variantId)}/prices/${encodeURIComponent(tier)}`,
          {
            method: "PUT",
            body: JSON.stringify({ price }),
          },
        ),
      () => `Updated ${tier} price for ${sku} to ${formatINR(price)}.`,
    );
  }

  async function handleCreateCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = newCategoryName.trim();
    if (trimmedName.length < 2) {
      setError("Category name must be at least 2 characters.");
      return;
    }
    await runMutation(
      () =>
        apiRequest<Category>("/categories", {
          method: "POST",
          body: JSON.stringify({
            name: trimmedName,
            description: newCategoryDescription.trim() || null,
          }),
        }),
      category => `Created category "${category.name}".`,
      category => {
        setNewCategoryName("");
        setNewCategoryDescription("");
        setNewProductCategoryId(category.id);
        setShowCreateCategory(false);
      },
    );
  }

  async function handleCreateProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = newProductName.trim();
    if (trimmedName.length < 2) {
      setError("Product name must be at least 2 characters.");
      return;
    }
    if (!newProductCategoryId) {
      setError("Select a category before creating a product.");
      return;
    }
    if (newProductSku.trim()) {
      if (newProductSku.trim().length < 3) {
        setError("Initial variant SKU must be at least 3 characters.");
        return;
      }
      const parsedPack = Number.parseInt(newProductPackSize.trim(), 10);
      if (!Number.isFinite(parsedPack) || parsedPack < 1) {
        setError("Initial variant pack size must be a positive whole number in grams.");
        return;
      }
      const imageCheck = validateVariantImageUrl(newProductImageUrl);
      if (!imageCheck.ok) {
        setError(imageCheck.error);
        return;
      }
    }

    const payload = buildProductCreatePayload({
      name: newProductName,
      categoryId: newProductCategoryId,
      description: newProductDescription,
      isActive: newProductActive,
      initialVariant: newProductSku.trim()
        ? {
            sku: newProductSku,
            packSizeG: newProductPackSize,
            imageUrl: newProductImageUrl,
            isActive: true,
          }
        : undefined,
    });

    await runMutation(
      () =>
        apiRequest<Product>("/products", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      created => `Created product "${created.name}".`,
      created => {
        setNewProductName("");
        setNewProductDescription("");
        setNewProductSku("");
        setNewProductPackSize("100");
        setNewProductImageUrl("");
        setSelectedProductId(created.id);
        if (created.variants.length) {
          setSelectedVariantId(created.variants[0].id);
        }
        setShowCreateProduct(false);
      },
    );
  }

  async function handleAddVariant(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProduct) return;
    const sku = addVariantSku.trim();
    if (sku.length < 3) {
      setError("Variant SKU must be at least 3 characters.");
      return;
    }
    const parsedPack = Number.parseInt(addVariantPackSize.trim(), 10);
    if (!Number.isFinite(parsedPack) || parsedPack < 1) {
      setError("Pack size must be a positive whole number in grams.");
      return;
    }
    const imageCheck = validateVariantImageUrl(addVariantImageUrl);
    if (!imageCheck.ok) {
      setError(imageCheck.error);
      return;
    }

    const payload = buildVariantCreatePayload({
      sku,
      packSizeG: addVariantPackSize,
      imageUrl: addVariantImageUrl,
      isActive: addVariantActive,
    });

    await runMutation(
      () =>
        apiRequest<Variant>(`/products/${encodeURIComponent(selectedProduct.id)}/variants`, {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      created => `Added variant ${created.sku} to "${selectedProduct.name}".`,
      created => {
        setAddVariantSku("");
        setAddVariantPackSize("250");
        setAddVariantImageUrl("");
        setAddVariantActive(true);
        setSelectedVariantId(created.id);
        setShowAddVariant(false);
      },
    );
  }

  return (
    <div className="panel-stack">
      <div className="data-caveat">
        <Tag size={16} />
        <p>
          <strong>Owner catalog editor.</strong> Changes save directly to the product and price-list APIs and record audit entries. Consumer MRP updates take effect on the storefront immediately while existing order line snapshots stay unchanged.
        </p>
      </div>

      {notice && (
        <div className="form-success" role="status">
          {notice}
        </div>
      )}
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}

      <div className="inline-actions catalog-toolbar">
        <button
          type="button"
          className={`button button-small ${showCreateProduct ? "button-dark" : "button-outline"}`}
          onClick={() => {
            setShowCreateProduct(open => !open);
            setShowCreateCategory(false);
          }}
        >
          <PackagePlus size={14} /> {showCreateProduct ? "Close new product form" : "New product"}
        </button>
        <button
          type="button"
          className={`button button-small ${showCreateCategory ? "button-dark" : "button-outline"}`}
          onClick={() => {
            setShowCreateCategory(open => !open);
            setShowCreateProduct(false);
          }}
        >
          <Plus size={14} /> {showCreateCategory ? "Close category form" : "New category"}
        </button>
        <button
          type="button"
          className="button button-outline button-small"
          onClick={() => setRefresh(value => value + 1)}
        >
          <RefreshCw size={14} /> Refresh catalog
        </button>
      </div>

      {showCreateCategory && (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Catalog taxonomy</span>
              <h2>Create category</h2>
              <p>Categories group products in storefront filters and sales reporting.</p>
            </div>
          </div>
          <form className="form-grid" onSubmit={handleCreateCategory}>
            <div className="field">
              <label htmlFor="new-category-name">Category name</label>
              <input
                id="new-category-name"
                required
                minLength={2}
                maxLength={100}
                disabled={busy}
                value={newCategoryName}
                onChange={event => setNewCategoryName(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="new-category-desc">Description (optional)</label>
              <input
                id="new-category-desc"
                maxLength={500}
                disabled={busy}
                value={newCategoryDescription}
                onChange={event => setNewCategoryDescription(event.target.value)}
              />
            </div>
            <div className="field-wide">
              <button className="button button-dark" disabled={busy}>
                {busy ? "Creating…" : "Create category"}
              </button>
            </div>
          </form>
        </section>
      )}

      {showCreateProduct && (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">New SKU line</span>
              <h2>Add a product</h2>
              <p>Create the product record and optional first variant SKU, then set tier prices below.</p>
            </div>
          </div>
          <form className="form-grid" onSubmit={handleCreateProduct}>
            <div className="field">
              <label htmlFor="new-product-name">Product name</label>
              <input
                id="new-product-name"
                required
                minLength={2}
                maxLength={200}
                disabled={busy}
                value={newProductName}
                onChange={event => setNewProductName(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="new-product-category">Category</label>
              <select
                id="new-product-category"
                required
                disabled={busy}
                value={newProductCategoryId}
                onChange={event => setNewProductCategoryId(event.target.value)}
              >
                <option value="">Choose a category</option>
                {categories.map(category => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field field-wide">
              <label htmlFor="new-product-description">Description (optional)</label>
              <textarea
                id="new-product-description"
                maxLength={1000}
                disabled={busy}
                value={newProductDescription}
                onChange={event => setNewProductDescription(event.target.value)}
              />
            </div>
            <div className="field-wide">
              <label className="catalog-check" htmlFor="new-product-active">
                <input
                  id="new-product-active"
                  type="checkbox"
                  disabled={busy}
                  checked={newProductActive}
                  onChange={event => setNewProductActive(event.target.checked)}
                />
                <span>Publish on storefront right away</span>
              </label>
            </div>
            <div className="field">
              <label htmlFor="new-product-sku">Initial variant SKU (optional)</label>
              <input
                id="new-product-sku"
                maxLength={50}
                disabled={busy}
                placeholder="e.g. YM-GARAM-100G"
                value={newProductSku}
                onChange={event => setNewProductSku(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="new-product-pack">Initial pack weight (g)</label>
              <input
                id="new-product-pack"
                type="number"
                min={1}
                step={1}
                disabled={busy || !newProductSku.trim()}
                value={newProductPackSize}
                onChange={event => setNewProductPackSize(event.target.value)}
              />
            </div>
            {newProductSku.trim() && (
              <VariantImageField
                inputId="new-product-image"
                value={newProductImageUrl}
                fallbackSeed={newProductSku}
                disabled={busy}
                onChange={setNewProductImageUrl}
              />
            )}
            <div className="field-wide">
              <button className="button button-dark" disabled={busy || !categories.length}>
                {busy ? "Creating…" : "Create product"}
              </button>
            </div>
          </form>
        </section>
      )}

      {productsApi.loading || categoriesApi.loading ? (
        <LoadingState variant="metrics" label="Loading catalog products and categories" />
      ) : productsApi.error ? (
        <ErrorState message={productsApi.error} />
      ) : categoriesApi.error ? (
        <ErrorState message={categoriesApi.error} />
      ) : products.length === 0 ? (
        <EmptyState
          title="No products in catalog."
          detail="Use New product above to create your first spice product."
          action={
            <button
              type="button"
              className="button button-dark button-small"
              onClick={() => setShowCreateProduct(true)}
            >
              Create first product
            </button>
          }
        />
      ) : (
        <div className="catalog-admin-grid">
          <aside className="panel catalog-list-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">Catalog ({filteredProducts.length})</span>
                <h3>Select a product</h3>
              </div>
            </div>
            <div className="catalog-list-filters">
              <label className="catalog-search">
                <Search size={14} />
                <span className="sr-only">Search catalog products or SKUs</span>
                <input
                  type="search"
                  placeholder="Search name, category, or SKU"
                  value={searchQuery}
                  onChange={event => setSearchQuery(event.target.value)}
                />
              </label>
              <div className="catalog-filter-selects">
                <select
                  aria-label="Filter by category"
                  value={filterCategoryId}
                  onChange={event => setFilterCategoryId(event.target.value)}
                >
                  <option value="">All categories</option>
                  {categories.map(category => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={event =>
                    setStatusFilter(event.target.value as "all" | "active" | "inactive")
                  }
                >
                  <option value="all">All statuses</option>
                  <option value="active">Active only</option>
                  <option value="inactive">Inactive only</option>
                </select>
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <EmptyState
                title="No matching products."
                detail="Try clearing your search or status filter."
                action={
                  <button
                    type="button"
                    className="button button-outline button-small"
                    onClick={() => {
                      setSearchQuery("");
                      setFilterCategoryId("");
                      setStatusFilter("all");
                    }}
                  >
                    Clear filters
                  </button>
                }
              />
            ) : (
              <ul className="catalog-item-list" aria-label="Catalog products">
                {filteredProducts.map(product => {
                  const selected = selectedProduct?.id === product.id;
                  const firstMrp = product.variants.find(
                    variant => variant.price !== null && variant.price !== undefined,
                  )?.price;
                  const skuList = product.variants.map(variant => variant.sku).slice(0, 2).join(", ");
                  return (
                    <li key={product.id}>
                      <button
                        type="button"
                        className={`catalog-item-btn ${selected ? "selected" : ""}`}
                        aria-pressed={selected}
                        onClick={() => setSelectedProductId(product.id)}
                      >
                        <div className="catalog-item-top">
                          <strong>{product.name}</strong>
                          <span
                            className={`chip ${product.is_active ? "chip-success" : "chip-danger"}`}
                          >
                            {product.is_active ? "Active" : "Inactive"}
                          </span>
                        </div>
                        <small>
                          {product.category_name || "Uncategorized"} · {product.variants.length}{" "}
                          {product.variants.length === 1 ? "variant" : "variants"}
                          {firstMrp !== undefined && firstMrp !== null
                            ? ` · MRP ${formatINR(firstMrp)}`
                            : ""}
                        </small>
                        {skuList && <code>{skuList}{product.variants.length > 2 ? " …" : ""}</code>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>

          <div className="panel-stack">
            {selectedProduct ? (
              <>
                <ProductEditorCard
                  product={selectedProduct}
                  categories={categories}
                  busy={busy}
                  onSave={handleSaveProduct}
                />

                <section className="panel">
                  <div className="panel-heading">
                    <div>
                      <span className="eyebrow">Packaging & photos</span>
                      <h3>Variants for {selectedProduct.name}</h3>
                      <p>Edit pack weights, pack imagery, or active visibility per SKU.</p>
                    </div>
                    <button
                      type="button"
                      className="button button-outline button-small"
                      onClick={() => setShowAddVariant(open => !open)}
                    >
                      <Plus size={14} /> {showAddVariant ? "Close add variant" : "Add variant"}
                    </button>
                  </div>

                  {showAddVariant && (
                    <form className="catalog-add-variant-box form-grid" onSubmit={handleAddVariant}>
                      <div className="field">
                        <label htmlFor="add-variant-sku">New SKU</label>
                        <input
                          id="add-variant-sku"
                          required
                          minLength={3}
                          maxLength={50}
                          disabled={busy}
                          placeholder="e.g. GM-1KG"
                          value={addVariantSku}
                          onChange={event => setAddVariantSku(event.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="add-variant-pack">Pack weight (g)</label>
                        <input
                          id="add-variant-pack"
                          type="number"
                          min={1}
                          step={1}
                          required
                          disabled={busy}
                          value={addVariantPackSize}
                          onChange={event => setAddVariantPackSize(event.target.value)}
                        />
                      </div>
                      <div className="field-wide">
                        <label className="catalog-check" htmlFor="add-variant-active">
                          <input
                            id="add-variant-active"
                            type="checkbox"
                            disabled={busy}
                            checked={addVariantActive}
                            onChange={event => setAddVariantActive(event.target.checked)}
                          />
                          <span>Active variant</span>
                        </label>
                      </div>
                      <VariantImageField
                        inputId="add-variant-image"
                        value={addVariantImageUrl}
                        fallbackSeed={addVariantSku || selectedProduct.id}
                        disabled={busy}
                        onChange={setAddVariantImageUrl}
                      />
                      <div className="field-wide">
                        <button className="button button-dark button-small" disabled={busy}>
                          {busy ? "Adding…" : "Add variant SKU"}
                        </button>
                      </div>
                    </form>
                  )}

                  {selectedProduct.variants.length === 0 ? (
                    <EmptyState
                      title="No variants on this product."
                      detail="Click Add variant above to create a SKU and pack size."
                    />
                  ) : (
                    <div className="catalog-variant-stack">
                      {selectedProduct.variants.map(variant => (
                        <VariantRowCard
                          key={variant.id}
                          variant={variant}
                          busy={busy}
                          selectedForPricing={selectedVariantId === variant.id}
                          onSelectPricing={() => setSelectedVariantId(variant.id)}
                          onSaveVariant={handleSaveVariant}
                        />
                      ))}
                    </div>
                  )}
                </section>

                <VariantPricingCard
                  variants={selectedProduct.variants}
                  selectedVariantId={selectedVariantId}
                  onSelectVariantId={setSelectedVariantId}
                  busy={busy}
                  onSavePrice={handleSavePrice}
                />
              </>
            ) : (
              <EmptyState
                title="Choose a product from the directory."
                detail="Select any item on the left to edit its name, category, description, variants, and tier pricing."
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
