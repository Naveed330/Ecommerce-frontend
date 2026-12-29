"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { FiChevronDown, FiSearch, FiCheck, FiSliders, FiStar, FiX } from "react-icons/fi";
import ProductCard from "../ProductSection/ProductCard";
import { useLocale, type TranslationKey } from "@/app/store/locale/LocaleContext";
import { useStoreProducts } from "@/app/store/lib/useStoreProducts";
import { activeSaleProduct, saleDeadlines } from "@/app/store/lib/saleProducts";
import { useSaleNow } from "@/app/store/lib/useSaleClock";
import type { ProductListParams } from "@/app/store/lib/storeApi";
import "@/app/store/category/Category.css";
import "./ProductBrowser.css";

const PAGE_SIZE = 24;

type SortKey = NonNullable<ProductListParams["sort"]>;

const SORT_OPTIONS: { value: SortKey; label: TranslationKey }[] = [
  { value: "featured", label: "category.sortPopular" },
  { value: "newest", label: "category.sortNewest" },
  { value: "price_asc", label: "category.sortLowHigh" },
  { value: "price_desc", label: "category.sortHighLow" },
  { value: "rating", label: "category.sortRating" },
  { value: "discount", label: "category.sortDiscount" },
];

const DELIVERY_OPTIONS = [
  { key: "freeDelivery", label: "product.freeDelivery" },
  { key: "expressDelivery", label: "category.expressDelivery" },
] as const;

interface Filters {
  sort: SortKey;
  page: number;
  brands: { id: string; name: string }[];
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  minDiscount?: number;
  inStock: boolean;
  onSale: boolean;
  freeDelivery: boolean;
  expressDelivery: boolean;
  /** Bumped by "Try again" so the same query is re-requested. */
  attempt: number;
}

const INITIAL_FILTERS: Filters = { sort: "featured", page: 1, brands: [], inStock: false, onSale: false, freeDelivery: false, expressDelivery: false, attempt: 0 };

// Catalog grid backed by GET /api/store/products. Remount (via `key`) when the category, collection or query changes.
export default function ProductBrowser({
  category,
  search,
  collection,
  categoryPage = false,
  searchPage = false,
  initialOnSale = false,
}: {
  categoryPage?: boolean;
  searchPage?: boolean;
  initialOnSale?: boolean;
  category?: string;
  search?: string;
  /** Collection key; its own product order becomes the default sort. */
  collection?: string;
}) {
  const { t, formatPrice, convertPrice, currency } = useLocale();
  const toolbarBrands = categoryPage || searchPage || Boolean(collection);
  const defaultSort: SortKey = collection ? "collection" : "featured";
  const [filters, setFilters] = useState<Filters>({ ...INITIAL_FILTERS, sort: defaultSort, onSale: initialOnSale });
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 901px)");
    const closeOnDesktop = () => { if (desktop.matches) dialog.current?.close(); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);
  const [draft, setDraft] = useState<{ min: string; max: string; currency: typeof currency; sliding?: boolean }>({
    min: "", max: "", currency,
  });
  const priceDraft = currency === draft.currency ? draft : {
    min: filters.minPrice === undefined ? "" : String(Number(convertPrice(filters.minPrice).toFixed(2))),
    max: filters.maxPrice === undefined ? "" : String(Number(convertPrice(filters.maxPrice).toFixed(2))),
    currency,
  };
  const invalidRange = priceDraft.min !== "" && priceDraft.max !== "" && Number(priceDraft.min) > Number(priceDraft.max);
  const sortOptions = collection
    ? [{ value: "collection" as SortKey, label: "category.sortRecommended" as TranslationKey }, ...SORT_OPTIONS.slice(1)]
    : SORT_OPTIONS;

  const { products, total, totalPages, facets, loading, error } = useStoreProducts({
    category,
    collection,
    search,
    sort: filters.sort,
    page: filters.page,
    limit: PAGE_SIZE,
    brand: filters.brands.map((brand) => brand.id).join(",") || undefined,
    minPrice: filters.minPrice,
    maxPrice: filters.maxPrice,
    minRating: filters.minRating,
    minDiscount: filters.minDiscount,
    inStock: filters.inStock,
    onSale: initialOnSale || filters.onSale,
    freeDelivery: filters.freeDelivery,
    expressDelivery: filters.expressDelivery,
    ...(filters.attempt ? { attempt: filters.attempt } : {}),
  } as ProductListParams);

  const saleNow = useSaleNow(saleDeadlines(products));
  const saleOnly = initialOnSale || filters.onSale;
  const visibleProducts = saleOnly
    ? products.map((product) => activeSaleProduct(product, saleNow)).filter((product): product is NonNullable<typeof product> => product !== null)
    : products;

  const update = (patch: Partial<Filters>) => {
    setFilters((current) => ({ ...current, page: 1, ...patch }));
  };

  const floor = facets ? Math.floor(convertPrice(facets.price.min)) : 0;
  const ceiling = facets ? Math.ceil(convertPrice(facets.price.max)) : 0;
  const clamp = (value: number) => Math.max(floor, Math.min(ceiling, value));
  const lower = clamp(Number(priceDraft.min || floor));
  const upper = clamp(Number(priceDraft.max || ceiling));
  const rate = convertPrice(1);
  const toAed = (value: string) => value === "" ? undefined : Number((Number(value) / rate).toFixed(2));
  const minPrice = toAed(priceDraft.min);
  const maxPrice = toAed(priceDraft.max);

  // Keep dragging smooth and only fetch once the handles settle.
  useEffect(() => {
    if (!priceDraft.sliding) return;
    const timer = window.setTimeout(() => {
      setFilters((current) => ({ ...current, page: 1, minPrice, maxPrice }));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [priceDraft.sliding, minPrice, maxPrice]);

  const slidePrice = (handle: "min" | "max", value: number) => {
    const min = handle === "min" ? Math.min(value, upper) : lower;
    const max = handle === "max" ? Math.max(value, lower) : upper;
    const next = {
      min: min === floor ? "" : String(min),
      max: max === ceiling ? "" : String(max),
      currency,
    };
    setDraft({ ...next, sliding: true });
  };

  const applyPrice = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (invalidRange) return;
    setDraft({ ...priceDraft, sliding: false });
    update({ minPrice, maxPrice });
    dialog.current?.close();
  };

  const sidebarCount =
    (toolbarBrands ? 0 : filters.brands.length) +
    DELIVERY_OPTIONS.filter(({ key }) => filters[key]).length +
    Number(filters.minPrice !== undefined || filters.maxPrice !== undefined) +
    Number(Boolean(filters.minRating)) +
    Number(Boolean(filters.minDiscount)) +
    Number(filters.inStock) +
    Number(filters.onSale);

  const resetFilters = () => {
    setDraft({ min: "", max: "", currency });
    setFilters((current) => ({ ...INITIAL_FILTERS, sort: current.sort, onSale: initialOnSale }));
  };

  const goToPage = (page: number) => {
    setFilters((current) => ({ ...current, page }));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const [brandQuery, setBrandQuery] = useState("");
  const brandMenu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!toolbarBrands) return;
    const closeOutside = (event: Event) => {
      const menu = brandMenu.current;
      if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, [toolbarBrands]);

  const query = brandQuery.trim().toLowerCase();
  const brands = (facets?.brands ?? []).filter((brand) => brand.name.toLowerCase().includes(query));
  const brandOptions = brands.map((brand) => (
      <label key={brand._id} className="store-browser-check">
        <input
          type="checkbox"
          checked={filters.brands.some((item) => item.id === brand._id)}
          onChange={(event) => update({ brands: event.target.checked
            ? [...filters.brands, { id: brand._id, name: brand.name }]
            : filters.brands.filter((item) => item.id !== brand._id) })}
        />
        <span>{brand.name}</span>
        <small>{brand.count}</small>
      </label>
    ));

  const controls = (
    <>
      <div className="store-filter-heading">
        <FiSliders size={17} aria-hidden="true" />
        <h2>{t("category.filters")}</h2>
        {sidebarCount > 0 && <span className="store-filter-count">{sidebarCount}</span>}
        <button type="button" className="store-filter-close" aria-label={t("checkout.close")} onClick={() => dialog.current?.close()}><FiX /></button>
      </div>
      <div className="store-filter-content">
        <div className="store-browser-group">
          <h3>{t("category.delivery")}</h3>
          {DELIVERY_OPTIONS.map(({ key, label }) => (
            <label key={key} className="store-browser-check">
              <input
                type="checkbox"
                checked={filters[key]}
                onChange={(event) => update({ [key]: event.target.checked })}
              />
              <span>{t(label)}</span>
            </label>
          ))}
        </div>

        <div className="store-browser-group">
          <h3>{t("checkout.discount")}</h3>
          <select
            className="store-category-sort"
            aria-label={t("checkout.discount")}
            value={filters.minDiscount ?? ""}
            onChange={(event) => update({ minDiscount: Number(event.target.value) || undefined })}
          >
            <option value="">{t("category.anyDiscount")}</option>
            {[5, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((percent) => (
              <option key={percent} value={percent}>{t("category.discountAtLeast", { percent })}</option>
            ))}
          </select>
        </div>

        <div className="store-browser-group">
          <h3>{t("category.priceRange")} <small>{currency}</small></h3>
          {ceiling > floor && (
            <div className="store-price-slider">
              <div className="store-price-track">
                <span style={{
                  insetInlineStart: ((lower - floor) / (ceiling - floor)) * 100 + "%",
                  insetInlineEnd: ((ceiling - upper) / (ceiling - floor)) * 100 + "%",
                }} />
              </div>
              {(["min", "max"] as const).map((handle) => (
                <input
                  key={handle}
                  type="range"
                  min={floor}
                  max={ceiling}
                  step={ceiling - floor < 10 ? 0.01 : 1}
                  value={handle === "min" ? lower : upper}
                  aria-label={t(handle === "min" ? "category.minPrice" : "category.maxPrice")}
                  aria-valuetext={currency + " " + (handle === "min" ? lower : upper)}
                  onChange={(event) => slidePrice(handle, event.target.valueAsNumber)}
                />
              ))}
            </div>
          )}
          <form className="store-browser-price" onSubmit={applyPrice}>
            <input
              type="number"
              min={0}
              step="0.01"
              inputMode="decimal"
              placeholder={String(floor)}
              value={priceDraft.min}
              onChange={(event) => setDraft({ ...priceDraft, sliding: false, min: event.target.value })}
              aria-label={t("category.minPrice")}
            />
            <span aria-hidden="true">–</span>
            <input
              type="number"
              min={0}
              step="0.01"
              inputMode="decimal"
              placeholder={facets ? String(ceiling) : ""}
              value={priceDraft.max}
              onChange={(event) => setDraft({ ...priceDraft, sliding: false, max: event.target.value })}
              aria-label={t("category.maxPrice")}
            />
            <button type="submit" aria-label={t("category.applyPrice")} disabled={invalidRange}>
              <FiCheck size={18} aria-hidden="true" />
            </button>
          </form>
          {invalidRange && <p className="store-browser-hint" role="alert">{t("category.invalidRange")}</p>}
          {!invalidRange && facets && facets.price.max > 0 && (
            <p className="store-browser-hint">
              {formatPrice(facets.price.min)} – {formatPrice(facets.price.max)}
            </p>
          )}
        </div>

        {!categoryPage && (
          <div className="store-browser-group">
            <h3>{t("category.customerRating")}</h3>
            {[4, 3, 2].map((rating) => (
              <button
                key={rating}
                type="button"
                className={`store-browser-rating${filters.minRating === rating ? " is-active" : ""}`}
                aria-pressed={filters.minRating === rating}
                onClick={() => update({ minRating: filters.minRating === rating ? undefined : rating })}
              >
                {Array.from({ length: 5 }, (_, index) => (
                  <FiStar key={index} size={14} className={index < rating ? "is-on" : undefined} aria-hidden="true" />
                ))}
                <span>{t("category.andUp", { rating })}</span>
              </button>
            ))}
          </div>
        )}

        {!toolbarBrands && facets && facets.brands.length > 0 && (
          <div className="store-browser-group">
            <h3>{t("category.brands")}</h3>
            {brandOptions}
          </div>
        )}

        {!categoryPage && (
          <div className="store-browser-group">
            <h3>{t("category.availability")}</h3>
            <label className="store-browser-check">
              <input type="checkbox" checked={filters.inStock} onChange={() => update({ inStock: !filters.inStock })} />
              <span>{t("category.inStockOnly")}</span>
            </label>
            {!initialOnSale && <label className="store-browser-check">
              <input type="checkbox" checked={filters.onSale} onChange={() => update({ onSale: !filters.onSale })} />
              <span>{t("category.onSaleOnly")}</span>
            </label>}
          </div>
        )}
      </div>
    </>
  );

  const chips = [
    ...DELIVERY_OPTIONS.filter(({ key }) => filters[key]).map(({ key, label }) => ({
      label: t(label),
      remove: () => update({ [key]: false }),
    })),
    ...filters.brands.map((brand) => ({ label: brand.name, remove: () => update({ brands: filters.brands.filter((item) => item.id !== brand.id) }) })),
    ...(filters.minDiscount ? [{
      label: t("category.discountAtLeast", { percent: filters.minDiscount }),
      remove: () => update({ minDiscount: undefined }),
    }] : []),
    ...(filters.minRating ? [{ label: t("category.andUp", { rating: filters.minRating }), remove: () => update({ minRating: undefined }) }] : []),
    ...(filters.inStock ? [{ label: t("category.inStockOnly"), remove: () => update({ inStock: false }) }] : []),
    ...(filters.onSale && !initialOnSale ? [{ label: t("category.onSaleOnly"), remove: () => update({ onSale: false }) }] : []),
    ...(filters.minPrice !== undefined || filters.maxPrice !== undefined ? [{
      label: [filters.minPrice === undefined ? "0" : formatPrice(filters.minPrice), filters.maxPrice === undefined ? "∞" : formatPrice(filters.maxPrice)].join(" – "),
      remove: () => {
        setDraft({ min: "", max: "", currency });
        update({ minPrice: undefined, maxPrice: undefined });
      },
    }] : []),
  ];

  return (
    <div className="store-category-layout store-browser">
      <aside className="store-browser-sidebar">{controls}</aside>
      <dialog ref={dialog} className="store-filter-sheet" aria-label={t("category.filters")}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        <div className="store-filter-sheet-body">
          {controls}
          <div className="store-filter-footer">
            <button type="button" onClick={resetFilters}>{t("category.resetFilters")}</button>
            <button type="button" disabled={invalidRange} onClick={() => dialog.current?.querySelector("form")?.requestSubmit()}>
              {t("category.showResults")}
            </button>
          </div>
        </div>
      </dialog>
      <div className="store-browser-results">
        <div className="store-category-toolbar">
          <button type="button" className="store-filter-toggle" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
            <FiSliders aria-hidden="true" />{t("category.filters")}
            {sidebarCount > 0 && <span className="store-filter-count">{sidebarCount}</span>}
          </button>
          <span className="store-category-count" aria-live="polite">
            {loading ? t("common.loading") : t(total === 1 ? "category.singleProduct" : "category.products", { count: total })}
          </span>
          {toolbarBrands && (
            <details
              className="catalog-brand-menu"
              ref={brandMenu}
              onToggle={(event) => {
                if (!event.currentTarget.open) setBrandQuery("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.currentTarget.open = false;
                  event.currentTarget.querySelector("summary")?.focus();
                }
              }}
            >
              <summary>
                {t("category.brands")}
                {filters.brands.length > 0 && <span className="store-filter-count">{filters.brands.length}</span>}
                <FiChevronDown aria-hidden="true" />
              </summary>
              <div className="catalog-brand-panel">
                <label className="catalog-brand-search">
                  <FiSearch aria-hidden="true" />
                  <input
                    type="search"
                    placeholder={t("category.searchBrands")}
                    aria-label={t("category.searchBrands")}
                    value={brandQuery}
                    onChange={(event) => setBrandQuery(event.target.value)}
                  />
                </label>
                <div className="catalog-brand-list">
                  {brands.length ? brandOptions : (
                    <p role="status">{loading ? t("common.loading") : t("category.noBrands")}</p>
                  )}
                </div>
                {filters.brands.length > 0 && (
                  <button type="button" onClick={() => update({ brands: [] })}>{t("category.clearBrands")}</button>
                )}
              </div>
            </details>
          )}
          <select
            className="store-category-sort"
            value={filters.sort}
            onChange={(event) => update({ sort: event.target.value as SortKey })}
            aria-label={t("category.sortBy")}
          >
            {sortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.label)}
              </option>
            ))}
          </select>
        </div>

        {chips.length > 0 && (
          <div className="store-active-filters">
            {chips.map((chip, index) => (
              <button type="button" key={chip.label + index} onClick={chip.remove}>{chip.label}<FiX aria-hidden="true" /></button>
            ))}
            <button type="button" className="store-browser-reset" onClick={resetFilters}>{t("category.resetFilters")}</button>
          </div>
        )}

        {loading && visibleProducts.length === 0 ? (
          <div className="store-category-grid" aria-busy="true">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="store-browser-skeleton" />
            ))}
          </div>
        ) : error ? (
          <div className="store-browser-empty" role="alert">
            <p>{t("common.errorLoad")}</p>
            <button
              type="button"
              className="store-outline-btn"
              onClick={() => setFilters((current) => ({ ...current, attempt: current.attempt + 1 }))}
            >
              {t("common.retry")}
            </button>
          </div>
        ) : visibleProducts.length > 0 ? (
          <div className="store-category-grid">
            {visibleProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="store-browser-empty" role="status">
            {searchPage && <span className="search-empty-icon"><FiSearch aria-hidden="true" /></span>}
            <p>{searchPage && !chips.length ? t("search.empty") : t("category.empty")}</p>
            {searchPage && !chips.length && <span>{t("search.emptyNote")}</span>}
            {chips.length > 0 ? (
              <button type="button" className="store-outline-btn" onClick={resetFilters}>
                {t("category.resetFilters")}
              </button>
            ) : (
              <Link href="/store/category" className="store-outline-btn">
                {t("nav.allCategories")}
              </Link>
            )}
          </div>
        )}

        {totalPages > 1 && (
          <nav className="store-pagination" aria-label="Product pages">
            <button
              type="button"
              disabled={filters.page <= 1}
              onClick={() => goToPage(filters.page - 1)}
              aria-label="Previous page"
            >
              ‹
            </button>
            {Array.from({ length: totalPages }, (_, index) => index + 1)
              .filter((number) => number === 1 || number === totalPages || Math.abs(number - filters.page) <= 2)
              .map((number, index, list) => (
                <span key={number} className="store-browser-page">
                  {index > 0 && number - list[index - 1] > 1 && <span aria-hidden="true">…</span>}
                  <button
                    type="button"
                    className={number === filters.page ? "is-active" : undefined}
                    aria-current={number === filters.page ? "page" : undefined}
                    onClick={() => goToPage(number)}
                  >
                    {number}
                  </button>
                </span>
              ))}
            <button
              type="button"
              disabled={filters.page >= totalPages}
              onClick={() => goToPage(filters.page + 1)}
              aria-label="Next page"
            >
              ›
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}
