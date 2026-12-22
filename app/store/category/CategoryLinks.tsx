"use client";

import Link from "next/link";
import { useSelector } from "react-redux";
import { FiGrid } from "react-icons/fi";
import type { RootState } from "@/app/redux/store";
import { useLocale } from "../locale/LocaleContext";

export default function CategoryLinks({ selected }: { selected?: string }) {
  const { t, localize } = useLocale();
  const { publicategory, isLoading } = useSelector((state: RootState) => state.publicCategory);
  const categories = publicategory.filter((entry) => entry.status === "ACTIVE" && entry.slug);
  return (
    <nav className="catalog-links" aria-label={t("category.categories")} aria-busy={isLoading}>
      <Link href="/store/category" aria-current={!selected ? "page" : undefined}>
        <FiGrid aria-hidden="true" />{t("category.allProducts")}
      </Link>
      {categories.map((item) => (
        <Link key={item._id} href={`/store/category/${item.slug}`}
          aria-current={selected === item.slug ? "page" : undefined}>
          {localize(item.name, item)}
        </Link>
      ))}
    </nav>
  );
}
