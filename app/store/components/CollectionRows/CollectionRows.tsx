"use client";

import { useEffect, useState } from "react";
import { FiGift } from "react-icons/fi";
import ProductSection from "../ProductSection/ProductSection";
import { toProductCard } from "../StoreHome/landingMappers";
import { useLocale } from "@/app/store/locale/LocaleContext";
import { fetchHomeCollections, type StoreCollection } from "@/app/store/lib/storeApi";
import "./FeaturedCollections.css";

type HomeCollectionsState =
  | { status: "loading"; collections: [] }
  | { status: "ready"; collections: StoreCollection[] }
  | { status: "failed"; collections: [] };

/** Active home-page collections (with products) from /api/store/collections. */
export function useHomeCollections() {
  const [state, setState] = useState<HomeCollectionsState>({ status: "loading", collections: [] });

  useEffect(() => {
    const controller = new AbortController();
    fetchHomeCollections(controller.signal).then(
      (collections) =>
        setState({ status: "ready", collections: collections.filter((entry) => (entry.products ?? []).length > 0) }),
      () => {
        if (!controller.signal.aborted) setState({ status: "failed", collections: [] });
      },
    );
    return () => controller.abort();
  }, []);

  return state;
}

// One storefront product row per collection key (new-arrival, recommended, packages…).
export function CollectionRow({ collection }: { collection: StoreCollection }) {
  const { localize } = useLocale();
  const products = (collection.products ?? []).map(toProductCard);
  const featured = ["new-arrival", "recommended", "packages"].includes(collection.key);
  const single = featured && products.length === 1;
  const classes = [
    "store-collection-row",
    "is-" + collection.key,
    featured && "featured-collection",
    single && "is-single-feature",
  ].filter(Boolean).join(" ");
  return (
    <ProductSection
      title={localize(collection.name, collection)}
      titleIcon={collection.key === "packages" ? <FiGift aria-hidden="true" /> : undefined}
      subtitle={collection.description ? localize(collection.description, collection, "description") : undefined}
      products={products}
      viewAllHref={`/store/collection/${encodeURIComponent(collection.key)}`}
      layout={single ? "grid" : collection.layout}
      className={classes}
    />
  );
}
