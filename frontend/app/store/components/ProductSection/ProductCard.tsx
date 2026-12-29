"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { FiCheck, FiChevronLeft, FiChevronRight, FiHeart, FiPlus, FiShoppingBag, FiStar, FiTruck, FiZap } from "react-icons/fi";
// import { useLocale } from "@/app/store/locale/LocaleContext";
import type { AppDispatch, RootState } from "@/app/redux/store";
import { addToCart, toggleWishlist } from "@/app/redux/slices/storeCartSlice";
import { pickArabicField } from "@/app/store/locale/dynamicText";
import { flyToCart } from "../CartDrawer/flyToCart";
import { isSaleLive, useSaleNow } from "../../lib/useSaleClock";
import { productHref } from "../../lib/productLinks";
import SaleTimer from "../SaleTimer/SaleTimer";
import "./ProductSection.css";
import { useLocale } from '../../../store/locale/LocaleContext';
export interface ProductImage {
    url: string;
    alt?: string;
    sortOrder?: number;
}

export interface Product {
    freeDelivery?: boolean;
    deliveryType?: "NORMAL" | "EXPRESS";
    id: string;
    /** Product slug, used to build links when `href` is absent. */
    slug?: string;
    /** Default variant added by the quick "Add to bag" buttons. */
    variantId?: string;
    /** True when the shopper must pick a size/colour on the product page first. */
    hasOptions?: boolean;
    outOfStock?: boolean;
    name: string;
    brandName?: string;
    image?: string;
    images?: (ProductImage | string)[];
    variants?: ProductVariantPreview[];
    /** Additional product photo. */
    hoverImage?: string;
    price: number;
    originalPrice?: number;
    discountPercentage?: number | null;
    discountLabel?: string;
    createdAt?: string;
    saleStartsAt?: string | null;
    saleEndsAt?: string | null;
    rating?: number;
    reviewCount?: number;
    href?: string;
}

export interface ProductVariantPreview {
    freeDelivery?: boolean;
    stockSummary?: { totalAvailable: number; status: string };
    id: string;
    name?: string;
    images?: (ProductImage | string)[];
    price: number;
    originalPrice?: number;
    discountPercentage?: number | null;
    saleStartsAt?: string | null;
    saleEndsAt?: string | null;
}

const FALLBACK_IMAGE = "/store/images/product-midnight.png";
const DEFAULT_HREF = "/store/product";
const ADDED_FEEDBACK_MS = 1600;
const NEW_PRODUCT_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

const sortedImageUrls = (product: Pick<Product, "images">) => {
    if (!Array.isArray(product.images)) return [];
    return [...product.images]
        .sort((a, b) => {
            const sortA = typeof a === "string" ? 0 : a.sortOrder ?? 0;
            const sortB = typeof b === "string" ? 0 : b.sortOrder ?? 0;
            return sortA - sortB;
        })
        .map((item) => (typeof item === "string" ? item : item.url))
        .filter(Boolean);
};

export const resolveProductImage = (product: Product) =>
    product.image || sortedImageUrls(product)[0] ||
    product.variants?.flatMap(sortedImageUrls)[0] || FALLBACK_IMAGE;

export function productSlides(product: Product) {
    const cover = resolveProductImage(product);
    const slides: { url: string; variant?: ProductVariantPreview }[] = [{ url: cover }];
    const seen = new Set([cover]);
    const append = (url: string, variant?: ProductVariantPreview) => {
        if (!url || seen.has(url)) return;
        seen.add(url);
        slides.push({ url, variant });
    };
    for (const variant of product.variants ?? []) {
        for (const url of sortedImageUrls(variant)) append(url, variant);
    }
    for (const url of sortedImageUrls(product)) append(url);
    if (product.hoverImage) append(product.hoverImage);
    return slides;
}

const discountPercent = (price: number, originalPrice?: number) =>
    typeof originalPrice === "number" && originalPrice > price
        ? Math.round(((originalPrice - price) / originalPrice) * 100)
        : 0;

export const RatingStars = ({ rating, size = 13 }: { rating: number; size?: number }) => (
    <span className="store-rating-stars" style={{ "--rating": rating } as React.CSSProperties} aria-hidden="true">
        <span className="store-rating-base">
            {Array.from({ length: 5 }, (_, i) => (
                <FiStar key={i} size={size} />
            ))}
        </span>
        <span className="store-rating-fill">
            {Array.from({ length: 5 }, (_, i) => (
                <FiStar key={i} size={size} />
            ))}
        </span>
    </span>
);

// Splits a formatted price so the amount can be emphasised and the currency de-emphasised,
// whichever side the locale puts the currency on ("AED 150" / "150 ?.?.").
export const PriceText = ({ value, className }: { value: string; className?: string }) => (
    <span className={className}>
        {value.split(/(\d(?:[\d.,]*\d)?)/).map((part, index) =>
            /[\d]/.test(part) ? (
                <span key={index} className="store-price-amount">
                    {part}
                </span>
            ) : part.trim() ? (
                <span key={index} className="store-price-currency">
                    {part.trim()}
                </span>
            ) : null,
        )}
    </span>
);

const ProductCard = ({ product }: { product: Product }) => {
    const { rating, reviewCount } = product;
    const href = product.slug || product.id
        ? productHref(product.slug, product.id)
        : product.href || DEFAULT_HREF;
    const needsOptions = Boolean(product.hasOptions);
    const unavailable = Boolean(product.outOfStock);
    const { t, formatPrice, localize, dir } = useLocale();
    const name = localize(product.name, product);
    const nameAr = pickArabicField(product as unknown as Record<string, unknown>, "name");
    const [now, setNow] = useState(() => Date.now());
    const createdAt = product.createdAt ? Date.parse(product.createdAt) : NaN;
    const isNew = Number.isFinite(createdAt) && createdAt <= now && now - createdAt < NEW_PRODUCT_WINDOW_MS;
    const saleNow = useSaleNow([product.saleEndsAt, ...(product.variants ?? []).map((variant) => variant.saleEndsAt)]);
    const onSale = (isSaleLive(product.saleEndsAt, saleNow) && product.originalPrice !== undefined && product.originalPrice > product.price)
        || Boolean(product.variants?.some((variant) => isSaleLive(variant.saleEndsAt, saleNow) && variant.originalPrice !== undefined && variant.originalPrice > variant.price));

    useEffect(() => {
        if (!Number.isFinite(createdAt)) return undefined;
        const refresh = window.setTimeout(() => setNow(Date.now()), 0);
        const remaining = createdAt + NEW_PRODUCT_WINDOW_MS - Date.now();
        const expiry = remaining > 0 && remaining <= NEW_PRODUCT_WINDOW_MS
            ? window.setTimeout(() => setNow(Date.now()), remaining)
            : undefined;
        return () => {
            window.clearTimeout(refresh);
            window.clearTimeout(expiry);
        };
    }, [createdAt]);

    const dispatch = useDispatch<AppDispatch>();
    const router = useRouter();
    const liked = useSelector((state: RootState) =>
        state.storeCart.wishlist.some((item) => item.id === product.id),
    );

    const imageRef = useRef<HTMLImageElement>(null);
    const [added, setAdded] = useState(false);
    const slides = productSlides(product);
    const [slideIndex, setSlideIndex] = useState(0);
    const current = slideIndex % slides.length;
    const { url: primaryImage, variant: activeVariant } = slides[current];
    const imageAlt = activeVariant?.name ? `${name} – ${activeVariant.name}` : name;
    // The card keeps its starting price while the photo gallery changes.
    const availableVariants = (product.variants ?? []).filter((variant) => variant.stockSummary?.status !== "OUT_OF_STOCK");
    const priceVariants = availableVariants.length ? availableVariants : product.variants ?? [];
    const effectivePrice = (variant: ProductVariantPreview) =>
        !isSaleLive(variant.saleEndsAt, saleNow) && variant.originalPrice !== undefined
            ? variant.originalPrice : variant.price;
    const pricedVariant = [...priceVariants].sort((a, b) => effectivePrice(a) - effectivePrice(b) || a.id.localeCompare(b.id))[0];
    const showFromPrice = priceVariants.some((variant) => effectivePrice(variant) !== effectivePrice(pricedVariant));
    const selectedPrice = pricedVariant?.price ?? product.price;
    const selectedOriginal = pricedVariant ? pricedVariant.originalPrice : product.originalPrice;
    const saleEndsAt = pricedVariant ? pricedVariant.saleEndsAt : product.saleEndsAt;
    const live = isSaleLive(saleEndsAt, saleNow);
    const price = !live && selectedOriginal !== undefined ? selectedOriginal : selectedPrice;
    const compareAt = live ? selectedOriginal : undefined;
    const originalPrice = compareAt !== undefined && compareAt > price ? compareAt : undefined;
    const swipeStart = useRef<number | null>(null);
    const moveSlide = (step: number) => {
        setSlideIndex((index) => (index + step + slides.length) % slides.length);
    };
    const savedPercent = (pricedVariant ?? product).discountPercentage;
    const percent = originalPrice === undefined ? 0 : savedPercent ?? discountPercent(price, originalPrice);
    const discountLabel = product.discountLabel ?? (percent ? `-${percent}%` : undefined);

    useEffect(() => {
        if (!added) return undefined;
        const timer = window.setTimeout(() => setAdded(false), ADDED_FEEDBACK_MS);
        return () => window.clearTimeout(timer);
    }, [added]);

    const lineItem = {
        id: product.id,
        freeDelivery: product.freeDelivery,
        variantId: pricedVariant?.id ?? product.variantId,
        slug: product.slug,
        href,
        name: product.name,
        nameAr,
        image: primaryImage,
        price,
        originalPrice,
    };

    const handleAdd = () => {
        if (unavailable) return;
        if (needsOptions) {
            router.push(href);
            return;
        }
        dispatch(addToCart(lineItem, 1, false));
        flyToCart(imageRef.current);
        setAdded(true);
    };

    const handleWishlist = () => {
        dispatch(toggleWishlist(lineItem));
    };

    return (
        <article className={`store-product-card${onSale ? " is-sale-product" : ""}`} onClick={(event) => {
            if (event.target instanceof Element && !event.target.closest("a, button, input, select, textarea, [role='button']")) {
                router.push(href);
            }
        }}>
            <div className="store-product-media">
                <Link href={href} className="store-product-image" draggable={false}
                    style={slides.length > 1 ? { touchAction: "pan-y pinch-zoom" } : undefined}
                    onTouchStart={(event) => {
                        swipeStart.current = event.touches.length === 1 ? event.touches[0].clientX : null;
                    }}
                    onTouchEnd={(event) => {
                        if (swipeStart.current === null || slides.length < 2) return;
                        const dx = event.changedTouches[0].clientX - swipeStart.current;
                        swipeStart.current = null;
                        if (Math.abs(dx) >= 36) {
                            moveSlide(Math.sign(dx) * (dir === "rtl" ? 1 : -1));
                        }
                    }}
                >
                    {/* Product images are served from the API/S3 host, which isn't registered with
                        next/image, so plain <img> is used here (same convention as HeroBanner). */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img ref={imageRef} src={primaryImage} alt={imageAlt} loading="lazy" draggable={false} />
                    <span className="store-product-shine" aria-hidden="true" />
                </Link>

                {(onSale || isNew) && (
                    <div className="store-product-badges">
                        <span className={`store-product-badge ${onSale ? "is-sale" : "is-new"}`}>
                            {onSale ? t("product.sale") : t("product.new")}
                        </span>
                    </div>
                )}

                <button
                    type="button"
                    className={`store-product-wishlist${liked ? " is-liked" : ""}`}
                    aria-label={t("nav.wishlist")}
                    aria-pressed={liked}
                    onClick={handleWishlist}
                >
                    <FiHeart size={17} aria-hidden="true" />
                </button>

                <button
                    type="button"
                    className={`store-product-quick${added ? " is-added" : ""}`}
                    onClick={handleAdd}
                    disabled={unavailable}
                    aria-label={`${unavailable ? t("product.outOfStock") : needsOptions ? t("product.chooseOptions") : t("product.addToBag")}: ${name}`}
                >
                    {added ? <FiCheck size={18} aria-hidden="true" /> : <FiPlus size={18} aria-hidden="true" />}
                </button>
            </div>

            {slides.length > 1 && (
                <div className="store-card-gallery" role="group" aria-label={name}>
                    <button type="button" aria-label={t("slider.prev")} onClick={() => moveSlide(-1)}>
                        <FiChevronLeft size={17} aria-hidden="true" />
                    </button>
                    <span aria-live="polite" dir="ltr">{current + 1} / {slides.length}</span>
                    <button type="button" aria-label={t("slider.next")} onClick={() => moveSlide(1)}>
                        <FiChevronRight size={17} aria-hidden="true" />
                    </button>
                </div>
            )}

            <div className="store-product-info">
                {product.brandName && <span className="store-product-brand">{localize(product.brandName)}</span>}
                <Link href={href} draggable={false}>
                    <h4 className="store-product-name">{name}</h4>
                </Link>

                {typeof rating === "number" && rating > 0 && (
                    <div className="store-product-rating">
                        <span className="store-product-rating-pill">
                            {rating.toFixed(1)}
                            <FiStar size={11} aria-hidden="true" />
                        </span>
                        {typeof reviewCount === "number" && (
                            <span className="store-product-rating-count">
                                {t("product.reviews", { count: reviewCount })}
                            </span>
                        )}
                    </div>
                )}

                <div className="store-product-pricing">
                    {showFromPrice && <span className="store-price-from">{t("product.fromPrice")}</span>}
                    <PriceText value={formatPrice(price)} className="store-product-price" />
                    {originalPrice !== undefined && (
                        <p className="store-product-was">
                            <s className="store-previous-price">{formatPrice(originalPrice)}</s>
                            {percent > 0 && (
                                <span className="store-product-off">
                                    {discountLabel === `-${percent}%` ? t("product.off", { percent }) : discountLabel}
                                </span>
                            )}
                        </p>
                    )}
                </div>
                {live && originalPrice !== undefined && saleEndsAt && (
                    <div className="store-product-sale-actions">
                        <SaleTimer endsAt={saleEndsAt} />
                        <Link href={href} className="store-sale-view">{t("product.viewOffer")}</Link>
                    </div>
                )}

                <p className="store-product-meta">
                    {product.deliveryType === "EXPRESS" && (
                        <span className="store-product-express">
                            <FiZap size={12} aria-hidden="true" />
                            {t("product.express")}
                        </span>
                    )}
                    {product.freeDelivery === true && (
                        <span className="store-product-free">
                            <FiTruck size={14} aria-hidden="true" />
                            {t("product.freeDelivery")}
                        </span>
                    )}
                </p>
            </div>

            <button
                type="button"
                className={`store-product-add${added ? " is-added" : ""}${unavailable ? " is-disabled" : ""}`}
                onClick={handleAdd}
                disabled={unavailable}
                aria-live="polite"
            >
                <span className="store-product-add-label">
                    <FiShoppingBag size={16} aria-hidden="true" />
                    {unavailable
                        ? t("product.outOfStock")
                        : needsOptions
                          ? t("product.chooseOptions")
                          : t("product.addToBag")}
                </span>
                <span className="store-product-add-done" aria-hidden={!added}>
                    <FiCheck size={16} aria-hidden="true" />
                    {t("product.added")}
                </span>
            </button>
        </article>
    );
};

export default ProductCard;
