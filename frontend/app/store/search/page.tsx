"use client";

import { use } from "react";
import Link from "next/link";
import { FiArrowUpRight, FiChevronRight, FiGrid, FiX } from "react-icons/fi";
import ProductBrowser from "../components/ProductBrowser/ProductBrowser";
import { useCategorySearch } from "../lib/useCategorySearch";
import { useLocale } from "../locale/LocaleContext";
import "../category/Category.css";
import "./Search.css";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const params = use(searchParams);
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const { t } = useLocale();
  const { matches, exactSlug } = useCategorySearch(query);

  return (
    <section className="store-page-section store-catalog-page store-search-page">
      <nav className="search-trail" aria-label={t("search.title")}>
        <Link href="/">{t("common.home")}</Link>
        <FiChevronRight aria-hidden="true" />
        <span aria-current="page">{t("search.title")}</span>
      </nav>

      <div className="search-heading">
        <h1>{query ? t("search.resultsFor", { q: query }) : t("category.allProducts")}</h1>
        {query && (
          <Link href="/store/search">
            <FiX aria-hidden="true" />{t("search.clear")}
          </Link>
        )}
      </div>

      {matches.length > 0 && (
        <nav className="search-categories" aria-label={t("category.categories")}>
          <span><FiGrid aria-hidden="true" />{t("category.categories")}</span>
          {matches.map((category) => (
            <Link key={category.id} href={category.href}>
              {category.label}<FiArrowUpRight aria-hidden="true" />
            </Link>
          ))}
        </nav>
      )}

      <ProductBrowser key={query} searchPage category={exactSlug} search={exactSlug ? undefined : query || undefined} />
    </section>
  );
}
