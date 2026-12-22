"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { FiArrowRight, FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { useLocale, type TranslationKey } from "@/app/store/locale/LocaleContext";

const SLIDE_INTERVAL_MS = 6500;
const SWIPE_THRESHOLD_PX = 50;

type FallbackSlide =
  | { id: string; kind: "image"; src: string; alt: string }
  | {
      id: string;
      kind: "designed";
      bg: string;
      product: string;
      eyebrow: TranslationKey;
      title: TranslationKey;
      copy: TranslationKey;
      href: string;
    };

const SLIDES: FallbackSlide[] = [
  {
    id: "signature",
    kind: "image",
    src: "/store/images/hero-bg.png",
    alt: "Oudwood Boutique — ليالي ساحرة من منتصف الليل",
  },
  {
    id: "elegant-oud",
    kind: "designed",
    bg: "/store/images/discount-bg.png",
    product: "/store/images/product-elegant-oud-hero.png",
    eyebrow: "hero.eyebrow",
    title: "promo.perfumes.title",
    copy: "promo.perfumes.copy",
    href: "/store/product",
  },
  {
    id: "mid-night",
    kind: "designed",
    bg: "/store/images/promo-bakhoor-bg.png",
    product: "/store/images/promo-perfumes-bottle.png",
    eyebrow: "section.newArrival",
    title: "hero.title",
    copy: "hero.copy",
    href: "/store/category",
  },
];

const pad = (value: number) => String(value).padStart(2, "0");

// Default home hero used until slides are configured in the CMS: a crossfading slider
// mixing the campaign image with "designed" slides (copy + floating product shot).
const FallbackHero = () => {
  const { t } = useLocale();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const swipeStart = useRef<number | null>(null);
  const count = SLIDES.length;

  const go = useCallback((index: number) => setActive((index + count) % count), [count]);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timer = window.setTimeout(() => go(active + 1), SLIDE_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [active, paused, go]);

  const onPointerDown = (event: ReactPointerEvent) => {
    if (event.pointerType === "mouse") return;
    swipeStart.current = event.clientX;
  };

  const onPointerUp = (event: ReactPointerEvent) => {
    if (swipeStart.current === null) return;
    const dx = event.clientX - swipeStart.current;
    swipeStart.current = null;
    if (Math.abs(dx) < SWIPE_THRESHOLD_PX) return;
    const rtl = document.documentElement.dir === "rtl";
    go(active + ((dx < 0) !== rtl ? 1 : -1));
  };

  return (
    <section
      className={`store-hero is-fallback${paused ? " is-paused" : ""}`}
      aria-roledescription="carousel"
      onPointerEnter={(event) => event.pointerType === "mouse" && setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (swipeStart.current = null)}
      style={{ "--hero-interval": `${SLIDE_INTERVAL_MS}ms` } as CSSProperties}
    >
      {SLIDES.map((slide, index) => {
        const isActive = index === active;
        return (
          <div
            key={slide.id}
            className={`store-hero-slide is-${slide.kind}${isActive ? " is-active" : ""}`}
            aria-hidden={!isActive}
            inert={!isActive}
          >
            {slide.kind === "image" ? (
              <Image
                src={slide.src}
                alt={slide.alt}
                fill
                priority
                className="store-hero-img"
                sizes="100vw"
              />
            ) : (
              <>
                <Image src={slide.bg} alt="" fill className="store-hero-img" sizes="100vw" />
                <div className="store-hero-designed">
                  <div className="store-hero-designed-copy">
                    <span className="store-hero-eyebrow store-hero-anim" style={{ "--d": 0 } as CSSProperties}>
                      {t(slide.eyebrow)}
                    </span>
                    <h2 className="store-hero-title store-hero-anim" style={{ "--d": 1 } as CSSProperties}>
                      {t(slide.title)}
                    </h2>
                    <p className="store-hero-text store-hero-anim" style={{ "--d": 2 } as CSSProperties}>
                      {t(slide.copy)}
                    </p>
                    <div className="store-hero-ctas store-hero-anim" style={{ "--d": 3 } as CSSProperties}>
                      <Link href={slide.href} className="store-solid-btn">
                        {t("hero.shopNow")}
                        <FiArrowRight size={16} aria-hidden="true" className="store-hero-cta-arrow" />
                      </Link>
                      <Link href="/store/category" className="store-outline-btn">
                        {t("hero.explore")}
                      </Link>
                    </div>
                  </div>
                  <div className="store-hero-designed-media">
                    <span className="store-hero-glow" aria-hidden="true" />
                    <span className="store-hero-ring" aria-hidden="true" />
                    <Image
                      src={slide.product}
                      alt={t(slide.title)}
                      width={520}
                      height={600}
                      className="store-hero-product"
                      sizes="(max-width: 600px) 60vw, 40vw"
                    />
                  </div>
                </div>
              </>
            )}
          </div>
        );
      })}

      <button
        type="button"
        className="store-hero-arrow is-prev"
        onClick={() => go(active - 1)}
        aria-label={t("slider.prev")}
      >
        <FiChevronLeft size={22} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="store-hero-arrow is-next"
        onClick={() => go(active + 1)}
        aria-label={t("slider.next")}
      >
        <FiChevronRight size={22} aria-hidden="true" />
      </button>

      <div className="store-hero-footer">
        <span className="store-hero-counter" aria-hidden="true">
          <strong key={active}>{pad(active + 1)}</strong> / {pad(count)}
        </span>
        <div className="store-hero-dots is-progress" role="tablist" aria-label="Hero slides">
          {SLIDES.map((slide, index) => (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={index === active}
              aria-label={`${index + 1} / ${count}`}
              className={`store-hero-dot${index === active ? " is-active" : ""}`}
              onClick={() => go(index)}
            >
              {index === active && <span key={active} className="store-hero-dot-fill" />}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FallbackHero;
