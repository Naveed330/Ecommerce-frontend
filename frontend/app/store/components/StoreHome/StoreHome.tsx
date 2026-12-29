"use client";

import { FiAlertCircle, FiPackage } from "react-icons/fi";
import { useLocale } from "@/app/store/locale/LocaleContext";
import { useStoreProducts } from "@/app/store/lib/useStoreProducts";
import { CollectionRow, useHomeCollections } from "../CollectionRows/CollectionRows";
import ProductSection from "../ProductSection/ProductSection";
import { firstProductImage, toProductCard } from "./landingMappers";
import { useSelector } from "react-redux";
import type { RootState } from "@/app/redux/store";
import HeroGrid, { CmsHeroGrid } from "../HeroGrid/HeroGrid";
import DealCountdown from "../DealCountdown/DealCountdown";
import "./HomeBanners.css";

export default function StoreHome() {
  const { t, localize } = useLocale();
  const home = useHomeCollections();
  const { sections, status } = useSelector((state: RootState) => state.landingPage);
  const banner = sections.find(section => section.type === "HERO_GRID" && section.isActive !== false);
  const { categoryPreviews = [], loading, error } = useStoreProducts({
    includeCategoryPreviews: true,
    sort: "newest",
    limit: 1, // Only the main product list is paginated. Previews cover all categories.
  });
  const busy = loading || home.status === "loading";
  const empty = !categoryPreviews.length && !home.collections.length;
  const failed = error || (empty && home.status === "failed");
  const previews = categoryPreviews.flatMap(category => {
    const image = category.products.map(firstProductImage).find(Boolean);
    if (!image) return [];
    return [{
      _id: category._id,
      placement: "MAIN" as const,
      title: localize(category.name, category),
      tagline: t("category.categories"),
      secondaryImageUrl: image,
      buttonLabel: t("hero.shopNow"),
      linkUrl: `/store/category/${encodeURIComponent(category.slug)}`,
    }];
  }).slice(0, 6);

  return (
    <div className="store-home" aria-busy={busy}>
      {status === "idle" || status === "loading" ? (
        <div className="home-banner-loading" aria-hidden="true" />
      ) : banner?.items.length ? (
        <HeroGrid items={banner.items} settings={banner.heroSettings} />
      ) : previews.length > 0 ? (
        <div className="home-category-banners">
          <CmsHeroGrid items={previews} trackClicks={false} />
        </div>
      ) : <HeroGrid items={undefined} />}
      {sections.filter((section) => section.type === "DEAL_COUNTDOWN" && section.isActive !== false && section.products?.length).map((section) => (
        <DealCountdown key={section._id} products={(section.products ?? []).map(toProductCard)}
          title={localize(section.title, section, "title") || t("deal.title")}
          subtitle={localize(section.subtitle, section, "subtitle")}
          endsAt={section.dealEndsAt} viewAllHref={!section.viewAllUrl || section.viewAllUrl === "/store/category" ? "/store/sale" : section.viewAllUrl} />
      ))}
      {(loading || (busy && empty)) && <div className="store-section store-home-loading" />}
      {!busy && (failed || empty) && (
        <section className="store-section store-catalog-notice" role={failed ? "alert" : "status"}>
          <span className="store-catalog-notice-icon" aria-hidden="true">
            {failed ? <FiAlertCircle /> : <FiPackage />}
          </span>
          <p className="store-section-subtitle">
            {failed ? t("section.productsError") : t("section.noProducts")}
          </p>
        </section>
      )}
      {categoryPreviews.length > 0 && (
        <div className="home-category-sections">
          {categoryPreviews.map((category) => (
            <ProductSection
              key={category._id}
              className="store-product-section--category"
              title={localize(category.name, category)}
              products={category.products.map(toProductCard)}
              viewAllHref={`/store/category/${encodeURIComponent(category.slug)}`}
              layout="grid"
            />
          ))}
        </div>
      )}
      {!loading && home.collections.map((collection) => (
        <CollectionRow key={collection._id} collection={collection} />
      ))}
    </div>
  );
}
