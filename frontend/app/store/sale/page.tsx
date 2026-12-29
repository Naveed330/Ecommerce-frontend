"use client";

import Link from "next/link";
import { FiZap } from "react-icons/fi";
import ProductBrowser from "../components/ProductBrowser/ProductBrowser";
import { useLocale } from "../locale/LocaleContext";
import "../category/Category.css";

export default function SalePage() {
  const { t } = useLocale();
  return (
    <section className="store-page-section store-catalog-page store-sale-page">
      <nav className="store-breadcrumb" aria-label={t("common.home")}>
        <Link href="/">{t("common.home")}</Link> &gt; {t("category.onSaleOnly")}
      </nav>
      <h1 className="store-page-title"><FiZap aria-hidden="true" /> {t("category.onSaleOnly")}</h1>
      <ProductBrowser categoryPage initialOnSale />
    </section>
  );
}
