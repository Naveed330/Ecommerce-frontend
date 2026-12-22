"use client";

import { useMemo } from "react";
import type { CSSProperties } from "react";
import Link from "next/link";
import { useSelector } from "react-redux";
import { FiArrowUpRight } from "react-icons/fi";
import type { RootState } from "@/app/redux/store";
import { useLocale, type TranslationKey } from "@/app/store/locale/LocaleContext";
import type { LandingCategory } from "@/app/website/landingPageTypes";
import { useCarousel } from "../Carousel/useCarousel";
import { CarouselArrows, CarouselProgress } from "../Carousel/CarouselControls";
import "../Carousel/Carousel.css";
import "./CategorySlider.css";

// Categories carry no artwork yet, so tiles cycle through brand product shots + tints.
const VISUALS = [
  { image: "/store/images/product-elegant-oud-hero.png", tint: "#efe6d6" },
  { image: "/store/images/promo-bakhoor-jar.png", tint: "#f3e3d3" },
  { image: "/store/images/new-arrival-bottle.png", tint: "#ece9e1" },
  { image: "/store/images/best-seller-spray.png", tint: "#e9eef0" },
  { image: "/store/images/packages-set.png", tint: "#f1e9dd" },
  { image: "/store/images/promo-perfumes-bottle.png", tint: "#efe2d8" },
];

const FALLBACK_CATEGORIES: { key: TranslationKey; slug: string }[] = [
  { key: "footer.depAr.perfumes", slug: "" },
  { key: "footer.depAr.bakhoor", slug: "" },
  { key: "footer.depAr.mukhammaria", slug: "" },
  { key: "footer.depAr.hairPerfume", slug: "" },
  { key: "footer.depAr.packages", slug: "" },
];

const CategorySlider = ({
  title,
  subtitle,
  categories,
}: {
  title?: string;
  subtitle?: string;
  categories?: LandingCategory[];
}) => {
  const { t, localize } = useLocale();
  const carousel = useCarousel({ loop: true });
  const { publicategory } = useSelector((state: RootState) => state.publicCategory);

  const tiles = useMemo(() => {
    const active = categories?.length
      ? categories
      : Array.isArray(publicategory)
        ? publicategory.filter((category) => category.status === "ACTIVE")
        : [];

    const source =
      active.length > 0
        ? active.map((category) => ({
            id: category._id ?? category.slug ?? category.name,
            name: localize(category.name, category),
            href: category.slug ? `/store/category/${category.slug}` : "/store/category",
            image: "imageUrl" in category ? category.imageUrl ?? undefined : undefined,
          }))
        : FALLBACK_CATEGORIES.map((category) => ({
            id: category.key,
            name: t(category.key),
            href: category.slug ? `/store/category/${category.slug}` : "/store/category",
            image: undefined,
          }));

    return source.map((tile, index) => {
      const visual = VISUALS[index % VISUALS.length];
      return { ...tile, tint: visual.tint, image: tile.image || visual.image };
    });
  }, [categories, publicategory, t, localize]);

  const heading = title || t("section.shopByCategory");

  return (
    <section className="store-section store-category-slider">
      <div className="store-section-head">
        <div className="store-section-head-copy">
          <h2 className="store-section-title">{heading}</h2>
          <p className="store-section-subtitle">{subtitle || t("section.categorySub")}</p>
        </div>
        <div className="store-section-head-actions">
          <CarouselArrows
            canPrev={carousel.canPrev}
            canNext={carousel.canNext}
            onPrev={carousel.prev}
            onNext={carousel.next}
          />
        </div>
      </div>

      <div
        className="store-carousel"
        style={{ "--per-view": 5, "--per-view-mobile": 2.4 } as CSSProperties}
        {...carousel.containerProps}
      >
        <div
          className="store-carousel-track"
          role="region"
          aria-roledescription="carousel"
          aria-label={heading}
          {...carousel.trackProps}
        >
          {tiles.map((tile) => (
            <Link
              key={tile.id}
              href={tile.href}
              className="store-category-tile"
              style={{ "--tile-tint": tile.tint } as CSSProperties}
              draggable={false}
            >
              <span className="store-category-tile-media">
                <span className="store-category-tile-ring" aria-hidden="true" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={tile.image} alt="" loading="lazy" draggable={false} />
              </span>
              <span className="store-category-tile-name">{tile.name}</span>
              <span className="store-category-tile-cta">
                {t("category.explore")}
                <FiArrowUpRight size={14} aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
        {carousel.overflow && (
          <CarouselProgress progress={carousel.progress} visible={carousel.visible} />
        )}
      </div>
    </section>
  );
};

export default CategorySlider;
