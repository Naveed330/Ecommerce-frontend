"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { FiAlertCircle, FiZap, FiChevronRight, FiHeart, FiMinus, FiPlus, FiShield, FiTruck, FiShoppingBag } from "react-icons/fi";
import "./Details.css";
import "./ProductPage.css";
import ProductSection from "../components/ProductSection/ProductSection";
import { PriceText, RatingStars, type Product } from "../components/ProductSection/ProductCard";
import { toProductCard } from "../components/StoreHome/landingMappers";
import { flyToCart } from "../components/CartDrawer/flyToCart";
import { useLocale } from "../locale/LocaleContext";
import type { AppDispatch, RootState } from "@/app/redux/store";
import { addToCart, toggleWishlist } from "@/app/redux/slices/storeCartSlice";
import {
    apiErrorMessage,
    fetchProductDetail,
    fetchRelatedProducts,
    type ProductDetailResponse,
    type ProductImage,
    type StoreVariant,
} from "../lib/storeApi";
import ProductGallery from "./ProductGallery";
import SaleTimer from "../components/SaleTimer/SaleTimer";
import { isSaleLive, useSaleNow } from "../lib/useSaleClock";

type Selection = Record<string, string>;

const FALLBACK_IMAGE = "/store/images/product-midnight.png";

const sortImages = (images: ProductImage[] = []) =>
    [...images].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)).map((image) => image.url).filter(Boolean);

const selectionOf = (variant: StoreVariant | undefined): Selection =>
    Object.fromEntries((variant?.options ?? []).map((option) => [option.attributeId, option.label]));

const matches = (variant: StoreVariant, selection: Selection) =>
    Object.entries(selection).every(([attributeId, label]) =>
        variant.options.some((option) => option.attributeId === attributeId && option.label === label),
    );

const variantLabel = (variant: StoreVariant | undefined) =>
    variant?.options.map((option) => option.label).join(" / ") || variant?.name || "";

const normalizeSlug = (value: string | null | undefined) => {
    const raw = String(value || "").trim();
    if (!raw) return "";
    const [withoutQuery] = raw.split(/[?#]/, 1);
    const [withoutExtraParam] = withoutQuery.split("&", 1);
    const clean = withoutExtraParam.trim();
    return ["", "undefined", "null"].includes(clean.toLowerCase()) ? "" : clean;
};

export default function ProductDetailsPage() {
    const searchParams = useSearchParams();
    const params = useParams<{ slug?: string | string[] }>();
    const slugFromParams = normalizeSlug(Array.isArray(params.slug) ? params.slug[0] : params.slug);
    const slugFromQuery = normalizeSlug(searchParams.get("slug"));
    const idFromQuery = normalizeSlug(searchParams.get("id"));
    const slug = slugFromParams || slugFromQuery || idFromQuery;
    const fallbackId = idFromQuery;
    const { t, formatPrice, localize } = useLocale();
    const router = useRouter();
    const dispatch = useDispatch<AppDispatch>();

    const [result, setResult] = useState<{ slug: string; data: ProductDetailResponse | null; error: string | null } | null>(null);
    const [related, setRelated] = useState<{ slug: string; products: Product[] }>({ slug: "", products: [] });
    const [selection, setSelection] = useState<Selection>({});
    const [activeImage, setActiveImage] = useState(0);
    const [variantPicked, setVariantPicked] = useState(false);
    const [quantity, setQuantity] = useState(1);
    const [added, setAdded] = useState(false);
    const [priceRefresh, setPriceRefresh] = useState(0);
    const loadedSlug = useRef("");

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: "instant" });
    }, [slug]);

    useEffect(() => {
        if (!slug) return undefined;
        const controller = new AbortController();
        const apply = (data: ProductDetailResponse) => {
            if (controller.signal.aborted) return;
            const firstAvailable =
                data.variants.find((variant) => variant.stockSummary.status !== "OUT_OF_STOCK") ?? data.variants[0];
            if (loadedSlug.current !== slug) {
                setSelection(selectionOf(firstAvailable));
                setVariantPicked(false);
                setActiveImage(0);
                setQuantity(1);
                loadedSlug.current = slug;
            }
            setResult({ slug, data, error: null });
            fetchRelatedProducts(data.product.slug || slug, 12).then(
                (products) => setRelated({ slug, products: products.map(toProductCard) }),
                () => setRelated({ slug, products: [] }),
            );
        };
        const fail = (error: unknown) => {
            if (!controller.signal.aborted) setResult({ slug, data: null, error: apiErrorMessage(error) });
        };
        // The ID identifies the selected product even if its slug has changed.
        fetchProductDetail(fallbackId || slug, controller.signal).then(apply, fail);
        return () => controller.abort();
    }, [fallbackId, slug, priceRefresh]);

    useEffect(() => {
        if (!added) return undefined;
        const timer = window.setTimeout(() => setAdded(false), 1600);
        return () => window.clearTimeout(timer);
    }, [added]);

    const data = result?.slug === slug ? result.data : null;
    const product = data?.product;
    const variants = useMemo(() => data?.variants ?? [], [data]);
    useEffect(() => {
        const now = Date.now();
        const next = Math.min(...variants.flatMap((entry) => [entry.saleStartsAt, entry.saleEndsAt])
            .filter((date): date is string => Boolean(date)).map(Date.parse).filter((time) => time > now));
        if (!Number.isFinite(next)) return undefined;
        const timer = window.setTimeout(() => setPriceRefresh((value) => value + 1), Math.min(next - now + 100, 2147483647));
        return () => window.clearTimeout(timer);
    }, [variants]);
    const variant = useMemo(
        () => variants.find((entry) => matches(entry, selection)) ?? (variants.length === 1 ? variants[0] : undefined),
        [variants, selection],
    );
    const saleNow = useSaleNow(variants.map((entry) => entry.saleEndsAt));

    const gallery = useMemo(() => {
        const variantImages = sortImages(variant?.images);
        const productImages = sortImages(product?.images);
        const merged = [...new Set(variantPicked ? [...variantImages, ...productImages] : [...productImages, ...variantImages])];
        return merged.length ? merged : [FALLBACK_IMAGE];
    }, [variant, product, variantPicked]);

    const liked = useSelector((state: RootState) =>
        product ? state.storeCart.wishlist.some((item) => item.id === product._id) : false,
    );

    if (!slug || (result?.slug === slug && !data)) {
        return (
            <section className="store-page-section store-pdp-empty">
                <FiAlertCircle size={40} aria-hidden="true" />
                <h1>{t("product.notFound")}</h1>
                {result?.error && <p>{result.error}</p>}
                <Link href="/store/category" className="store-solid-btn">
                    {t("cart.continueShopping")}
                </Link>
            </section>
        );
    }

    if (!product) {
        return (
            <section className="store-page-section" aria-busy="true">
                <div className="store-details-layout store-pdp-skeleton">
                    <div className="store-pdp-skeleton-media" />
                    <div className="store-pdp-skeleton-info">
                        <span />
                        <span />
                        <span />
                        <span />
                    </div>
                </div>
            </section>
        );
    }

    const productName = localize(product.name, product);
    const saleLive = isSaleLive(variant?.saleEndsAt, saleNow);
    const price = !saleLive && variant?.compareAtPrice != null
        ? variant.compareAtPrice : variant?.sellingPrice ?? variants[0]?.sellingPrice ?? 0;
    const compareAt = saleLive ? variant?.compareAtPrice ?? null : null;
    const originalPrice = compareAt !== null && compareAt > price ? compareAt : undefined;
    const percent = originalPrice !== undefined ? variant?.discountPercentage ?? Math.round(((originalPrice - price) / originalPrice) * 100) : 0;
    const stock = variant?.stockSummary.totalAvailable ?? 0;
    const stockStatus = variant?.stockSummary.status ?? "OUT_OF_STOCK";
    const canBuy = Boolean(variant) && stockStatus !== "OUT_OF_STOCK";
    const maxQty = Math.max(1, Math.min(99, stock));
    const qty = Math.min(quantity, maxQty);
    const label = variantLabel(variant);
    const category = product.categories?.[0];
    const image = gallery[0];
    const descriptionText = product.description || product.shortDescription || "";

    const pickValue = (attributeId: string, value: string) => {
        setVariantPicked(true);
        const next = { ...selection, [attributeId]: value };
        const exact = variants.find((entry) => matches(entry, next));
        if (exact) {
            setSelection(next);
        } else {
            // Keep the clicked value and adopt the closest variant for the other attributes.
            const candidates = variants.filter((entry) => matches(entry, { [attributeId]: value }));
            const best = candidates.find((entry) => entry.stockSummary.status !== "OUT_OF_STOCK") ?? candidates[0];
            setSelection(best ? selectionOf(best) : next);
        }
        setActiveImage(0);
        setQuantity(1);
    };

    const valueState = (attributeId: string, value: string) => {
        const withValue = variants.filter((entry) => matches(entry, { ...selection, [attributeId]: value }));
        if (!withValue.length) return "unavailable";
        return withValue.some((entry) => entry.stockSummary.status !== "OUT_OF_STOCK") ? "available" : "soldout";
    };

    const lineItem = {
        id: product._id,
        freeDelivery: product.freeDelivery,
        variantId: variant?._id,
        slug: product.slug,
        name: product.name,
        image,
        price,
        originalPrice,
        variant: label || undefined,
    };
    const productLinkKey = (product.slug || product._id || "").trim();
    const productHref = productLinkKey
        ? `/store/product?slug=${encodeURIComponent(productLinkKey)}${product._id && product._id !== productLinkKey ? `&id=${encodeURIComponent(product._id)}` : ""}`
        : "/store/product";

    const handleAdd = () => {
        if (!canBuy) return;
        dispatch(addToCart(lineItem, qty));
        flyToCart(document.querySelector<HTMLImageElement>(".store-details-main-img"));
        setAdded(true);
    };

    const handleBuyNow = () => {
        if (!canBuy || !variant) return;
        router.push(
            `/store/checkout?${new URLSearchParams({
                product: product._id,
                variant: variant._id,
                qty: String(qty),
                name: product.name,
                image,
                price: String(price),
                ...(product.freeDelivery ? { freeDelivery: "1" } : {}),
                ...(label ? { size: label } : {}),
            })}`,
        );
    };

    return (
        <section className="store-page-section store-pdp">
            <nav className="store-breadcrumb store-pdp-breadcrumb" aria-label={t("common.home")}>
                <Link href="/">{t("common.home")}</Link><FiChevronRight aria-hidden="true" />
                {category ? (
                    <Link href={`/store/category/${category.slug}`}>{localize(category.name, category)}</Link>
                ) : (
                    <Link href="/store/category">{t("category.allProducts")}</Link>
                )}
                <FiChevronRight aria-hidden="true" /><span aria-current="page">{productName}</span>
            </nav>

            <div className="store-details-layout">
                <ProductGallery images={gallery} name={productName} discount={percent}
                    index={activeImage} select={setActiveImage} />

                <div className="store-details-info">
                    <div className="store-details-head">
                        <div>
                            {product.brand?.name && (
                                <p className="store-pdp-brand">{t("product.brand", { brand: product.brand.name })}</p>
                            )}
                            <h1 className="store-details-title">{productName}</h1>
                            {product.reviewCount > 0 && (
                                <div className="store-pdp-rating">
                                    <span>{product.rating.toFixed(1)}</span>
                                    <RatingStars rating={product.rating} size={15} />
                                    <span className="store-pdp-rating-count">
                                        {t("product.globalRatings", { count: product.reviewCount })}
                                    </span>
                                </div>
                            )}
                        </div>
                        <button
                            type="button"
                            className={`store-details-wishlist${liked ? " is-liked" : ""}`}
                            aria-label={t("nav.wishlist")}
                            aria-pressed={liked}
                            onClick={() =>
                                dispatch(
                                    toggleWishlist({
                                        id: product._id,
                                        variantId: variant?._id,
                                        freeDelivery: product.freeDelivery,
                                        slug: product.slug,
                                        href: productHref,
                                        name: product.name,
                                        image,
                                        price,
                                        originalPrice,
                                    }),
                                )
                            }
                        >
                            <FiHeart size={20} aria-hidden="true" />
                        </button>
                    </div>

                    <div className="pdp-pricing">
                        <div className="store-details-price-row">
                            {percent > 0 && <span className="store-pdp-percent">-{percent}%</span>}
                            <PriceText value={formatPrice(price)} className="store-details-price" />
                            {originalPrice !== undefined && <s className="store-details-original store-previous-price">{formatPrice(originalPrice)}</s>}
                        </div>
                        {originalPrice !== undefined && percent > 0 && (
                            <p className="store-pdp-save">
                                {t("product.youSave", { amount: formatPrice(originalPrice - price), percent })}
                            </p>
                        )}
                    </div>
                    {saleLive && originalPrice !== undefined && variant?.saleEndsAt && (
                        <div className="store-product-sale-actions">
                            <SaleTimer endsAt={variant.saleEndsAt} startsAt={variant.saleStartsAt} />
                        </div>
                    )}

                    <p className={`store-pdp-stock is-${stockStatus.toLowerCase()}`}>
                        {!variant
                            ? t("product.unavailableCombo")
                            : stockStatus === "OUT_OF_STOCK"
                              ? t("product.outOfStock")
                              : stockStatus === "LOW_STOCK"
                                ? t("product.onlyLeft", { count: stock })
                                : t("product.inStockShort")}
                    </p>

                    {(product.deliveryType === "EXPRESS" || product.freeDelivery) && (
                        <div className="pdp-delivery">
                            {product.deliveryType === "EXPRESS" && (
                                <span><FiZap aria-hidden="true" />{t("category.expressDelivery")}</span>
                            )}
                            {product.freeDelivery && (
                                <span className="is-free"><FiTruck aria-hidden="true" />{t("product.freeDelivery")}</span>
                            )}
                        </div>
                    )}

                    {product.shortDescription && <p className="store-details-desc">{product.shortDescription}</p>}

                    {data.variantOptions.map((group) => (
                        <div key={group.attributeId} className="store-pdp-option-group">
                            <p className="store-details-row-label">
                                {group.name}: <strong>{selection[group.attributeId] ?? ""}</strong>
                            </p>
                            <div className="store-ml-options store-pdp-options">
                                {group.values.map((value) => {
                                    const state = valueState(group.attributeId, value);
                                    return (
                                        <button
                                            key={value}
                                            type="button"
                                            className={`${selection[group.attributeId] === value ? "is-active" : ""} is-${state}`}
                                            aria-pressed={selection[group.attributeId] === value}
                                            onClick={() => pickValue(group.attributeId, value)}
                                        >
                                            {value}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}

                    <div className="store-pdp-quantity">
                        <p className="store-details-row-label">{t("product.quantity")}</p>
                        <div className="store-details-options">
                            <div className="store-details-stepper">
                                <button
                                    type="button"
                                    aria-label={t("cart.decrease", { name: productName })}
                                    disabled={qty <= 1}
                                    onClick={() => setQuantity(Math.max(1, qty - 1))}
                                >
                                    <FiMinus size={14} aria-hidden="true" />
                                </button>
                                <span>{qty}</span>
                                <button
                                    type="button"
                                    aria-label={t("cart.increase", { name: productName })}
                                    disabled={!canBuy || qty >= maxQty}
                                    onClick={() => setQuantity(Math.min(maxQty, qty + 1))}
                                >
                                    <FiPlus size={14} aria-hidden="true" />
                                </button>
                            </div>
                            {canBuy && stock > 0 && stock < 99 && qty >= maxQty && (
                                <span className="store-pdp-max">{t("product.maxQty", { count: stock })}</span>
                            )}
                        </div>
                    </div>

                    <div className="store-details-cta-row">
                        <button type="button" className="store-solid-btn" onClick={handleAdd} disabled={!canBuy}>
                            <FiShoppingBag size={18} aria-hidden="true" />
                            {added ? t("product.added") : canBuy ? t("product.addToBag") : t("product.outOfStock")}
                        </button>
                        <button type="button" className="store-outline-btn" onClick={handleBuyNow} disabled={!canBuy}>
                            {t("product.buyNow")}
                        </button>
                    </div>

                    <ul className="store-pdp-perks">
                        <li>
                            <FiShield size={18} aria-hidden="true" />
                            {t("product.securePayment")}
                        </li>
                    </ul>

                    {variant?.sku && <p className="store-pdp-sku">{t("product.sku", { sku: variant.sku })}</p>}
                </div>
            </div>

            <nav className="store-pdp-section-nav" aria-label={t("product.details")}>
                {(descriptionText || product.attributes.length > 0) && <a href="#product-details">{t("product.details")}</a>}
                {related.slug === slug && related.products.length > 0 && <a href="#related-products">{t("section.relatedProducts")}</a>}
            </nav>

            {(descriptionText || product.attributes.length > 0) && (
                <div className="store-pdp-details" id="product-details">
                    <h2 className="store-reviews-title">{t("product.details")}</h2>
                    <div className="store-pdp-details-content">
                    {descriptionText && (
                        <div className="store-pdp-description">
                            <h3>{t("product.description")}</h3>
                            {descriptionText.split(/\n{2,}/).map((paragraph, index) => (
                                <p key={index}>{paragraph}</p>
                            ))}
                        </div>
                    )}
                    {product.attributes.length > 0 && (
                        <table className="store-pdp-specs">
                            <tbody>
                                {product.attributes
                                    .filter((attribute) => attribute.name && attribute.displayValue)
                                    .map((attribute) => (
                                        <tr key={attribute.name}>
                                            <th scope="row">{attribute.name}</th>
                                            <td>{attribute.displayValue}</td>
                                        </tr>
                                    ))}
                            </tbody>
                        </table>
                    )}
                    </div>
                </div>
            )}

            {related.slug === slug && related.products.length > 0 && (
                <div id="related-products" className="store-pdp-related-wrap">
                    <ProductSection title={t("section.relatedProducts")} products={related.products}
                        layout="grid" className="store-pdp-related" />
                </div>
            )}

            {/* Mobile-only sticky buy bar, like marketplace apps. */}
            {canBuy && (
                <div className="store-pdp-sticky">
                    <span aria-live="polite">{formatPrice(price * qty)}</span>
                    <button type="button" className="store-solid-btn" onClick={handleAdd}>
                        {added ? t("product.added") : t("product.addToBag")}
                    </button>
                </div>
            )}
        </section>
    );
}
