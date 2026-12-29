"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { isAxiosError } from "axios";
import { FiAlertCircle, FiClock, FiGift, FiLayers, FiStar } from "react-icons/fi";
import "../../category/Category.css";
import ProductBrowser from "../../components/ProductBrowser/ProductBrowser";
import { useLocale } from "../../locale/LocaleContext";
import { fetchStoreCollection, type StoreCollection } from "../../lib/storeApi";
import CatalogHeader from "../../components/ProductBrowser/CatalogHeader";

// Storefront page for a collection key, e.g. /store/collection/new-arrival.
export default function CollectionPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = use(params);
  const { t, localize } = useLocale();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; collection: StoreCollection | null; missing?: boolean } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchStoreCollection(key, controller.signal).then(
      (collection) => setResult({ key, collection }),
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setResult({ key, collection: null, missing: isAxiosError(error) && error.response?.status === 404 });
        }
      },
    );
    return () => controller.abort();
  }, [key, attempt]);

  const loaded = result?.key === key;
  const collection = loaded ? result.collection : null;

  if (loaded && !collection) {
    return (
      <section className="store-page-section store-browser-empty collection-error" role="alert">
        <FiAlertCircle size={40} aria-hidden="true" />
        <h1>{t(result.missing ? "collection.notFound" : "common.errorLoad")}</h1>
        {!result.missing && (
          <button type="button" className="store-outline-btn" onClick={() => {
            setResult(null);
            setAttempt(value => value + 1);
          }}>{t("common.retry")}</button>
        )}
        <Link href="/store/category" className="store-solid-btn">
          {t("cart.continueShopping")}
        </Link>
      </section>
    );
  }

  const title = collection ? localize(collection.name, collection) : t("common.loading");
  const theme = collection?.key ?? key;
  const Icon = theme === "packages" ? FiGift : theme === "recommended" ? FiStar
    : theme === "new-arrival" ? FiClock : FiLayers;

  return (
    <main className="store-page-section store-catalog-page catalog-detail" data-collection={theme}>
      <CatalogHeader
        title={title}
        description={collection?.description ? localize(collection.description, collection, "description") : undefined}
        loading={!loaded}
        icon={<Icon aria-hidden="true" />}
      />
      <ProductBrowser key={key} collection={key} />
    </main>
  );
}
