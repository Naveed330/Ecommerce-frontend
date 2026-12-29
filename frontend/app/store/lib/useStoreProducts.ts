"use client";

import { useEffect, useMemo, useState } from "react";
import type { Product } from "../components/ProductSection/ProductCard";
import { toProductCard } from "../components/StoreHome/landingMappers";
import { fetchProducts, type ProductListParams, type ProductListResponse } from "./storeApi";

interface StoreProductsState {
  key: string;
  data: ProductListResponse | null;
  error: boolean;
}

// Fetches a product list from /api/store/products and maps it to ProductCard props.
// Pass `null` to skip the request (e.g. while the search query is empty).
export function useStoreProducts(params: ProductListParams | null) {
  const key = params ? JSON.stringify(params) : "";
  const [state, setState] = useState<StoreProductsState>({ key: "", data: null, error: false });
  const [priceRefresh, setPriceRefresh] = useState(0);

  useEffect(() => {
    if (!key) return undefined;
    const controller = new AbortController();
    fetchProducts(JSON.parse(key) as ProductListParams, controller.signal).then(
      (data) => setState({ key, data, error: false }),
      (error: unknown) => {
        if (!controller.signal.aborted) {
          console.error("Unable to load products", error);
          setState({ key, data: null, error: true });
        }
      },
    );
    return () => controller.abort();
  }, [key, priceRefresh]);

  useEffect(() => {
    const now = Date.now();
    const dates = (state.data?.products ?? []).flatMap((product) => [
      product.saleStartsAt, product.saleEndsAt,
      ...(product.variants ?? []).flatMap((variant) => [variant.saleStartsAt, variant.saleEndsAt]),
    ]).filter((date): date is string => Boolean(date)).map(Date.parse).filter((time) => time > now);
    const next = Math.min(...dates);
    if (!Number.isFinite(next)) return undefined;
    const timer = window.setTimeout(() => setPriceRefresh((value) => value + 1), Math.min(next - now + 100, 2147483647));
    return () => window.clearTimeout(timer);
  }, [state.data]);

  const current = state.key === key ? state : null;
  const products: Product[] = useMemo(
    () => (current?.data?.products ?? []).map(toProductCard),
    [current?.data],
  );

  return {
    products,
    total: current?.data?.total ?? 0,
    totalPages: current?.data?.totalPages ?? 0,
    // Keep filter controls mounted while the next result set loads.
    facets: state.data?.facets ?? null,
    categoryPreviews: current?.data?.categoryPreviews,
    loading: Boolean(key) && !current,
    error: current?.error ?? false,
  };
}
