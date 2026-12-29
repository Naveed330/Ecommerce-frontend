"use client";

import axios from "axios";
import { useEffect, useState } from "react";
import { useAuthConfig } from "../../website/landing-page/cmsApi";

// Admin API for merchandising collections (/api/product-collections).

export type CollectionSort = "manual" | "newest" | "price_asc" | "price_desc" | "rating";

export interface ProductCollection {
  _id: string;
  name: string;
  nameAr: string;
  key: string;
  description: string;
  descriptionAr: string;
  isActive: boolean;
  showOnHome: boolean;
  homeLimit: number;
  layout: "carousel" | "grid";
  sort: CollectionSort;
  sortOrder: number;
  productCount: number;
  activeProductCount: number;
}

export interface CollectionProduct {
  _id: string;
  name: string;
  slug: string;
  status: string;
  image: string | null;
}

export type CollectionInput = Partial<
  Pick<
    ProductCollection,
    "name" | "nameAr" | "key" | "description" | "descriptionAr" | "isActive" | "showOnHome" | "homeLimit" | "layout" | "sort"
  >
>;

export const SORT_LABELS: Record<CollectionSort, string> = {
  manual: "Manual order",
  newest: "Newest first",
  price_asc: "Price: low to high",
  price_desc: "Price: high to low",
  rating: "Best rated",
};

type Config = ReturnType<typeof useAuthConfig>;

const base = () => `${(process.env.NEXT_PUBLIC_API_URL || "").replace(/\/+$/, "")}/product-collections`;

export const listCollections = (config: Config) =>
  axios.get<{ collections: ProductCollection[] }>(base(), config).then(({ data }) => data.collections ?? []);

export const getCollection = (config: Config, id: string) =>
  axios
    .get<{ collection: ProductCollection; products: CollectionProduct[] }>(`${base()}/${id}`, config)
    .then(({ data }) => data);

export const createCollection = (config: Config, body: CollectionInput) =>
  axios.post<{ collection: ProductCollection }>(base(), body, config).then(({ data }) => data.collection);

export const updateCollection = (config: Config, id: string, body: CollectionInput) =>
  axios.patch<{ collection: ProductCollection }>(`${base()}/${id}`, body, config).then(({ data }) => data.collection);

export const deleteCollection = (config: Config, id: string) =>
  axios.delete<{ productsUpdated: number }>(`${base()}/${id}`, config).then(({ data }) => data);

export const setCollectionProducts = (config: Config, id: string, productIds: string[]) =>
  axios
    .put<{ products: CollectionProduct[] }>(`${base()}/${id}/products`, { productIds }, config)
    .then(({ data }) => data.products);

export const reorderCollections = (config: Config, ids: string[]) => axios.put(`${base()}/reorder`, { ids }, config);

export const seedDefaultCollections = (config: Config) =>
  axios.post<{ created: number; message: string }>(`${base()}/seed-defaults`, {}, config).then(({ data }) => data);

/** Collections for pickers (product create/edit). */
export function useCollections() {
  const config = useAuthConfig();
  const [state, setState] = useState<{ collections: ProductCollection[]; loading: boolean; error: boolean }>({
    collections: [],
    loading: true,
    error: false,
  });

  useEffect(() => {
    let cancelled = false;
    listCollections(config).then(
      (collections) => {
        if (!cancelled) setState({ collections, loading: false, error: false });
      },
      () => {
        if (!cancelled) setState({ collections: [], loading: false, error: true });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [config]);

  return state;
}
