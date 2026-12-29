"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "@/app/redux/store";
import { getPublicCategory } from "@/app/redux/slices/publicCategory";
import { useLocale } from "@/app/store/locale/LocaleContext";
import "./CategorySection.css";

// Shop-by-category strip, rendered on the storefront landing page using the
// same `state.publicCategory.publicategory` data shown in the category filters.
const CategorySection = () => {
  const { t } = useLocale();
  const dispatch = useDispatch<AppDispatch>();
  const { publicategory, isLoading } = useSelector(
    (state: RootState) => state.publicCategory,
  );

  useEffect(() => {
    dispatch(getPublicCategory());
  }, [dispatch]);

  if (!isLoading && publicategory.length === 0) {
    return null;
  }

  return (
    <section className="store-section store-category-section">
      <div className="store-section-head">
        <h2 className="store-section-title">{t("section.shopByCategory")}</h2>
      </div>

      <div className="store-category-strip">
        {isLoading && publicategory.length === 0
          ? Array.from({ length: 6 }, (_, index) => (
              <span
                key={`category-skeleton-${index}`}
                className="store-category-pill is-skeleton"
                aria-hidden="true"
              />
            ))
          : publicategory.map((category) => (
              <Link
                key={category._id ?? category.slug}
                href={`/store/category/${category.slug}`}
                className="store-category-pill"
              >
                {category.name}
              </Link>
            ))}
      </div>
    </section>
  );
};

export default CategorySection;
