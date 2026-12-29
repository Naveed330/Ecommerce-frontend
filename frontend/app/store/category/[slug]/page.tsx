"use client";

import { use, useEffect, useState } from "react";
import Image from "next/image";
import { useSelector } from "react-redux";
import { FiGrid } from "react-icons/fi";
import "../Category.css";
import ProductBrowser from "../../components/ProductBrowser/ProductBrowser";
import CatalogHeader from "../../components/ProductBrowser/CatalogHeader";
import { useLocale } from "../../locale/LocaleContext";
import type { RootState } from "@/app/redux/store";
import "./CategoryDetail.css";

export default function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const { t, localize } = useLocale();
  const { publicategory, isLoading } = useSelector((state: RootState) => state.publicCategory);
  const [failedImage, setFailedImage] = useState<string>();
  const category = publicategory.find(entry => entry.slug === slug && entry.status === "ACTIVE");
  const title = category
    ? localize(category.name, category)
    : isLoading ? t("common.loading") : slug.replace(/-/g, " ");
  const image = category?.imageUrl;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [slug]);

  return (
    <main className="store-page-section store-catalog-page catalog-detail category-detail">
      <CatalogHeader
        title={title}
        description={category?.description ? localize(category.description, category, "description") : undefined}
        loading={isLoading && !category}
        icon={image && image !== failedImage ? (
          <Image src={image} width={108} height={108} unoptimized alt="" onError={() => setFailedImage(image)} />
        ) : <FiGrid aria-hidden="true" />}
      />
      <ProductBrowser categoryPage key={slug} category={slug} />
    </main>
  );
}
