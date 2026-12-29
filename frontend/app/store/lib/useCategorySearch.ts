"use client";

import { useSelector } from "react-redux";
import type { RootState } from "@/app/redux/store";
import { useLocale } from "../locale/LocaleContext";

export function useCategorySearch(query: string) {
  const { localize } = useLocale();
  const categories = useSelector((state: RootState) => state.publicCategory.publicategory);
  const term = query.trim().toLowerCase();
  const matches = categories
    .filter((category) => category.status === "ACTIVE" && category.slug)
    .map((category) => {
      const label = localize(category.name, category);
      const names = [category.name.toLowerCase(), label.toLowerCase()];
      return {
        id: category._id,
        label,
        slug: category.slug,
        href: `/store/category/${category.slug}`,
        exact: names.includes(term),
        matches: names.some((name) => name.includes(term)),
      };
    })
    .filter((category) => category.matches)
    .sort((a, b) => Number(b.exact) - Number(a.exact));

  const exactSlug = matches[0]?.exact && !matches[1]?.exact ? matches[0].slug : undefined;
  return { matches, exactSlug };
}
