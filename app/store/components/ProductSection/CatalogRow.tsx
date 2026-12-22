"use client";

import ProductSection from "../ProductSection/ProductSection";
import type { Product } from "../ProductSection/ProductCard";
import { useStoreProducts } from "@/app/store/lib/useStoreProducts";
import type { ProductListParams } from "@/app/store/lib/storeApi";

interface CatalogRowProps {
  title: string;
  subtitle?: string;
  params: ProductListParams;
  viewAllHref?: string;
  layout?: "carousel" | "grid";
  /** Shown only when the catalog has no matching products (e.g. a brand-new store). */
  fallback?: Product[];
  /** Product ids to hide, e.g. items already in the bag. */
  excludeIds?: string[];
}

// A product carousel filled live from the catalog API.
export default function CatalogRow({ title, subtitle, params, viewAllHref, layout, fallback = [], excludeIds = [] }: CatalogRowProps) {
  const { products, loading, error } = useStoreProducts(params);
  const visible = products.filter((product) => !excludeIds.includes(product.id));
  const shown = visible.length > 0 ? visible : loading ? [] : error || products.length === 0 ? fallback : [];

  return <ProductSection title={title} subtitle={subtitle} products={shown} viewAllHref={viewAllHref} layout={layout} />;
}
