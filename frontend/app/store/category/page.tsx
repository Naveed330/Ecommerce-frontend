"use client";

import Link from "next/link";
import CategoryLinks from "./CategoryLinks";
import "./Category.css";
import ProductBrowser from "../components/ProductBrowser/ProductBrowser";
import { useLocale } from "../locale/LocaleContext";

export default function CategoryIndexPage() {
  const { t } = useLocale();

  return (
    <section className="store-page-section store-catalog-page store-category-page">
      <p className="store-breadcrumb">
        <Link href="/">{t("common.home")}</Link> &gt; {t("category.allProducts")}
      </p>

      <h1 className="store-page-title">{t("category.allProducts")}</h1>
      <CategoryLinks />

      <ProductBrowser categoryPage />
    </section>
  );
}
