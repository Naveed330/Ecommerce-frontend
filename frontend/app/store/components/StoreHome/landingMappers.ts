"use client";

import { useCallback } from "react";
import { useLocale } from "@/app/store/locale/LocaleContext";
import type { StoreProductSummary } from "@/app/website/landingPageTypes";
import type { Product } from "../ProductSection/ProductCard";
import { productHref } from "@/app/store/lib/productLinks";
export { productHref } from "@/app/store/lib/productLinks";

export const toProductCard = (product: StoreProductSummary): Product => {
  const price = Number(product.price || 0);
  const compareAt = Number(product.compareAtPrice || 0);
  const reviewCount = Number(product.reviewCount || 0);

  return {
    id: product._id,
    discountPercentage: product.discountPercentage,
    saleStartsAt: product.saleStartsAt,
    saleEndsAt: product.saleEndsAt,
    deliveryType: product.deliveryType,
    freeDelivery: product.freeDelivery,
    slug: product.slug,
    variantId: product.defaultVariantId ?? undefined,
    hasOptions: Number(product.variantCount || 0) > 1,
    name: product.name,
    brandName: product.brand?.name,
    images: product.images ?? [],
    variants: (product.variants ?? []).map((variant) => ({
      id: variant._id,
      stockSummary: variant.stockSummary,
      discountPercentage: variant.discountPercentage,
      saleStartsAt: variant.saleStartsAt,
      saleEndsAt: variant.saleEndsAt,
      freeDelivery: variant.freeDelivery,
      name: variant.name,
      images: variant.images ?? [],
      price: Number(variant.sellingPrice || 0),
      originalPrice: variant.compareAtPrice !== null && variant.compareAtPrice !== undefined
        ? Number(variant.compareAtPrice)
        : undefined,
    })),
    price,
    originalPrice: compareAt > price ? compareAt : undefined,
    createdAt: product.createdAt,
    rating: reviewCount > 0 ? Number(product.rating || 0) : undefined,
    reviewCount: reviewCount > 0 ? reviewCount : undefined,
    outOfStock: product.stockSummary?.status === "OUT_OF_STOCK",
    href: productHref(product.slug, product._id),
  };
};

export const firstProductImage = (product: Pick<StoreProductSummary, "images">) =>
  [...(product.images ?? [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))[0]?.url;

/** Returns `(source, field)` → localized CMS text, preferring `${field}Ar` in Arabic. */
export const useCmsText = () => {
  const { localize } = useLocale();
  return useCallback(
    <T extends object>(source: T | null | undefined, field: keyof T & string) => {
      if (!source) return "";
      const value = (source as Record<string, unknown>)[field];
      return localize(typeof value === "string" ? value : "", source, field).trim();
    },
    [localize],
  );
};
