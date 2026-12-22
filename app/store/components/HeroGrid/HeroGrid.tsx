"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSelector } from "react-redux";
import { FiArrowRight, FiChevronLeft, FiChevronRight, FiZap } from "react-icons/fi";
import type { RootState } from "@/app/redux/store";
import { getHeroEntryImageUrl } from "@/app/redux/slices/getPublicSlice";
import { useLocale } from "@/app/store/locale/LocaleContext";
import {
  DEFAULT_HERO_SETTINGS,
  getApiBase,
  isHeroItemLive,
  type HeroSettings,
  type LandingItem,
} from "@/app/website/landingPageTypes";
import { useCmsText } from "../StoreHome/landingMappers";
import "./HeroGrid.css";

const SIDE_TONES = ["is-dark", "is-sand"];
const MOBILE_QUERY = "(max-width: 640px)";

const usePrefersReducedMotion = () => {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  return reduced;
};

// Counts banner clicks for the CMS without delaying navigation.
const trackHeroClick = (itemId: string) => {
  const url = `${getApiBase()}/landing-page/items/${encodeURIComponent(itemId)}/click`;
  try {
    if (navigator.sendBeacon?.(url)) return;
    void fetch(url, { method: "POST", keepalive: true }).catch(() => undefined);
  } catch {
    // Tracking must never break the link.
  }
};

const HeroPicture = ({ item, className, alt }: { item: LandingItem; className: string; alt: string }) => {
  const desktop = item.imageUrl || item.mobileImageUrl;
  if (!desktop) return null;
  return (
    <picture>
      {item.mobileImageUrl && item.imageUrl && <source media={MOBILE_QUERY} srcSet={item.mobileImageUrl} />}
      {/* CMS media is served from the API host, which isn't registered with next/image. */}
      <img src={desktop} alt={alt} className={className} />
    </picture>
  );
};

const HeroBackground = ({
  item,
  fullBleed = false,
  alt = "",
  playVideo = true,
}: {
  item: LandingItem;
  fullBleed?: boolean;
  alt?: string;
  playVideo?: boolean;
}) => {
  const reducedMotion = usePrefersReducedMotion();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  return (
    <>
      <HeroPicture item={item} alt={alt} className={fullBleed ? "store-hg-cms-img" : "store-hg-bg store-cms-fill"} />
      {playVideo && !reducedMotion && item.backgroundVideoUrl && failedUrl !== item.backgroundVideoUrl && (
        <video
          key={item.backgroundVideoUrl}
          src={item.backgroundVideoUrl}
          poster={item.imageUrl || undefined}
          className={fullBleed ? "store-hg-cms-img store-hg-video" : "store-hg-bg store-hg-video"}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden="true"
          onError={() => {
            console.error("Hero background video failed to load.");
            setFailedUrl(item.backgroundVideoUrl || null);
          }}
        />
      )}
    </>
  );
};

const HeroLogo = ({ item }: { item: LandingItem }) => item.logoUrl ? (
  // The card's accessible name comes from its visible campaign text.
  // eslint-disable-next-line @next/next/no-img-element
  <img src={item.logoUrl} alt="" className="store-hg-logo" />
) : null;

// Splits banners into rotating main slides and side tiles. Banners saved before placements existed fall back
// to the original rule: first banner is the main card, the next two are side cards.
const splitBanners = (items: LandingItem[], settings: HeroSettings) => {
  const hasPlacements = items.some((item) => item.placement);
  let slides = hasPlacements ? items.filter((item) => item.placement !== "SIDE") : items.slice(0, 1);
  let sides = hasPlacements ? items.filter((item) => item.placement === "SIDE") : items.slice(1, 3);
  if (!slides.length && sides.length) [slides, sides] = [[sides[0]], sides.slice(1)];
  if (settings.layout === "FULL_WIDTH") sides = [];
  return { slides, sides: sides.slice(0, 2) };
};

interface BannerProps {
  item: LandingItem;
  onNavigate?: (item: LandingItem) => void;
}

const MainSlide = ({ item, active, onNavigate }: BannerProps & { active: boolean }) => {
  const text = useCmsText();
  const title = text(item, "title");
  const subtitle = text(item, "subtitle");
  const badge = text(item, "badge");
  const button = text(item, "buttonLabel");
  const tagline = text(item, "tagline");
  const alt = text(item, "altText");
  const hasMedia = Boolean(item.imageUrl || item.mobileImageUrl || item.backgroundVideoUrl);
  const fullBleed = hasMedia && !item.secondaryImageUrl;
  const hasCopy = Boolean(item.logoUrl || tagline || badge || title || subtitle || button);
  const theme = item.textTheme ?? "AUTO";
  const panel = hasCopy && (theme === "PANEL" || (theme === "AUTO" && fullBleed));
  const light = theme === "LIGHT";
  const align = (item.textAlign ?? "START").toLowerCase();

  return (
    <Link
      href={item.linkUrl || "/store/category"}
      className={`store-hg-main store-hg-slide${fullBleed ? " is-cms" : ""}${active ? " is-active" : ""}${light ? " is-light" : ""} is-align-${align}`}
      style={light ? ({ "--hero-scrim": (item.overlayOpacity ?? 35) / 100 } as CSSProperties) : undefined}
      aria-hidden={!active}
      tabIndex={active ? undefined : -1}
      aria-label={!hasCopy && alt ? alt : undefined}
      onClick={() => onNavigate?.(item)}
    >
      <HeroBackground item={item} fullBleed={fullBleed} alt={hasCopy ? "" : alt} playVideo={active} />
      {light && <span className="store-hg-scrim" aria-hidden="true" />}
      {hasCopy && (
        <div className={`store-hg-copy${panel ? " is-overlay" : ""}`}>
          <HeroLogo item={item} />
          {tagline && <p className="store-hg-tagline">{tagline}</p>}
          {badge && <span className="store-hg-tag">{badge}</span>}
          {title && (active ? <h1 className="store-hg-title">{title}</h1> : <p className="store-hg-title">{title}</p>)}
          {subtitle && <p className="store-hg-text">{subtitle}</p>}
          {button && (
            <span className="store-hg-cta">
              {button}
              <FiArrowRight size={16} aria-hidden="true" />
            </span>
          )}
        </div>
      )}
      {item.secondaryImageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.secondaryImageUrl} alt={alt || ""} className="store-hg-product"
          onLoad={({ currentTarget }) => {
            currentTarget.classList.toggle("is-portrait", currentTarget.naturalHeight > currentTarget.naturalWidth);
          }} />
      )}
    </Link>
  );
};

const HeroCarousel = ({
  slides,
  settings,
  onNavigate,
}: {
  slides: LandingItem[];
  settings: HeroSettings;
  onNavigate?: (item: LandingItem) => void;
}) => {
  const { t } = useLocale();
  const reducedMotion = usePrefersReducedMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = slides.length;
  const current = count ? index % count : 0;
  const go = useCallback((next: number) => setIndex(((next % count) + count) % count), [count]);

  useEffect(() => {
    if (count < 2 || !settings.autoplay || reducedMotion || paused) return undefined;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") setIndex((value) => (value + 1) % count);
    }, Math.max(3, settings.intervalSeconds) * 1000);
    return () => window.clearInterval(timer);
  }, [count, settings.autoplay, settings.intervalSeconds, reducedMotion, paused]);

  // Swipe support on touch screens.
  const touchStart = useRef<React.Touch | null>(null);

  return (
    <div
      className="store-hg-carousel"
      role="region"
      aria-roledescription="carousel"
      aria-label={t("hero.carousel")}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(event) => {
        touchStart.current = event.touches.length === 1 ? event.touches[0] : null;
      }}
      onTouchCancel={() => { touchStart.current = null; }}
      onTouchEnd={(event) => {
        const start = touchStart.current;
        touchStart.current = null;
        const end = event.changedTouches[0];
        if (!start || !end) return;
        const delta = end.clientX - start.clientX;
        if (Math.abs(delta) < 40 || Math.abs(delta) <= Math.abs(end.clientY - start.clientY)) return;
        const forward = document.documentElement.dir === "rtl" ? delta > 0 : delta < 0;
        go(current + (forward ? 1 : -1));
      }}
    >
      {slides.map((item, slideIndex) => (
        <MainSlide key={item._id} item={item} active={slideIndex === current} onNavigate={onNavigate} />
      ))}

      {count > 1 && (
        <div className="store-hg-controls">
          <button
            type="button"
            className="store-hg-arrow is-prev"
            aria-label={t("slider.prev")}
            onClick={() => go(current - 1)}
          >
            <FiChevronLeft size={22} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="store-hg-arrow is-next"
            aria-label={t("slider.next")}
            onClick={() => go(current + 1)}
          >
            <FiChevronRight size={22} aria-hidden="true" />
          </button>
          <div className="store-hg-dots">
            {slides.map((item, slideIndex) => (
              <button
                key={item._id}
                type="button"
                className={slideIndex === current ? "is-active" : undefined}
                aria-label={t("hero.goToSlide", { number: slideIndex + 1 })}
                aria-current={slideIndex === current}
                onClick={() => go(slideIndex)}
              >
                {slideIndex === current && settings.autoplay && !reducedMotion && !paused && (
                  <span
                    key={`${current}-${paused}`}
                    className="store-hg-dot-progress"
                    style={{ animationDuration: `${settings.intervalSeconds}s` }}
                  />
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const SideCard = ({ item, index, onNavigate }: BannerProps & { index: number }) => {
  const text = useCmsText();
  const title = text(item, "title");
  const subtitle = text(item, "subtitle");
  const badge = text(item, "badge");
  const button = text(item, "buttonLabel");
  const tagline = text(item, "tagline");
  const alt = text(item, "altText");
  const tone = item.textTheme === "LIGHT" ? "is-dark" : item.textTheme === "DARK" ? "is-sand" : SIDE_TONES[index % SIDE_TONES.length];

  return (
    <Link
      href={item.linkUrl || "/store/category"}
      className={`store-hg-side ${tone}`}
      aria-label={!title && alt ? alt : undefined}
      onClick={() => onNavigate?.(item)}
    >
      <HeroBackground item={item} />
      <div className="store-hg-side-copy">
        <HeroLogo item={item} />
        {tagline && <p className="store-hg-tagline">{tagline}</p>}
        {badge && (
          <span className={`store-hg-tag${index === 0 ? " is-red" : ""}`}>
            {index === 0 && <FiZap size={13} aria-hidden="true" />}
            {badge}
          </span>
        )}
        {title && <h2>{title}</h2>}
        {subtitle && <p>{subtitle}</p>}
        {button && (
          <span className="store-hg-link">
            {button}
            <FiArrowRight size={14} aria-hidden="true" />
          </span>
        )}
      </div>
      {item.secondaryImageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.secondaryImageUrl} alt={alt || title} className="store-hg-side-img" />
      )}
    </Link>
  );
};

// Banner grid driven by the landing page CMS: rotating main slides plus up to two side tiles.
export const CmsHeroGrid = ({
  items,
  settings = DEFAULT_HERO_SETTINGS,
  trackClicks = true,
}: {
  items: LandingItem[];
  settings?: HeroSettings;
  trackClicks?: boolean;
}) => {
  const { slides, sides } = useMemo(() => splitBanners(items, settings), [items, settings]);
  const onNavigate = trackClicks ? (item: LandingItem) => trackHeroClick(item._id) : undefined;
  if (!slides.length) return null;

  return (
    <section className={`store-section store-hero-grid${sides.length === 0 ? " is-single" : ""}`}>
      <HeroCarousel slides={slides} settings={settings} onNavigate={onNavigate} />
      {sides.map((item, index) => (
        <SideCard key={item._id} item={item} index={index} onNavigate={onNavigate} />
      ))}
    </section>
  );
};

// Hero at the top of the home page. With CMS items it shows the scheduled banners; without, the built-in hero.
const HeroGrid = ({ items, settings }: { items?: LandingItem[]; settings?: HeroSettings }) => {
  if (items) {
    // The API already hides unscheduled banners; re-check so long-open tabs drop banners that just ended.
    const activeItems = items.filter((item) => isHeroItemLive(item));
    return activeItems.length ? (
      <CmsHeroGrid items={activeItems} settings={{ ...DEFAULT_HERO_SETTINGS, ...settings }} />
    ) : null;
  }
  return <StaticHeroGrid />;
};

const StaticHeroGrid = () => {
  const { t, formatPrice, localize } = useLocale();
  const { publicData } = useSelector((state: RootState) => state.publicData);

  // When the CMS has hero images, the first one is used as the static main banner.
  const cmsBanner = useMemo(() => {
    for (const store of publicData) {
      const entry = store.homepage?.heroSection?.find((item) => getHeroEntryImageUrl(item));
      if (entry) return { entry, src: getHeroEntryImageUrl(entry) as string };
    }
    return null;
  }, [publicData]);

  const cmsHeading = cmsBanner?.entry.heading?.trim()
    ? localize(cmsBanner.entry.heading, cmsBanner.entry, "heading")
    : "";
  const cmsSubheading = cmsBanner?.entry.subheading?.trim()
    ? localize(cmsBanner.entry.subheading, cmsBanner.entry, "subheading")
    : "";

  return (
    <section className="store-section store-hero-grid">
      {cmsBanner ? (
        <Link href="/store/category" className="store-hg-main is-cms">
          {/* CMS media is served from the API host, which isn't registered with next/image. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cmsBanner.src} alt={cmsHeading || t("home.heroTitle")} className="store-hg-cms-img" />
          {(cmsHeading || cmsSubheading) && (
            <div className="store-hg-copy is-overlay">
              {cmsHeading && <h1 className="store-hg-title">{cmsHeading}</h1>}
              {cmsSubheading && <p className="store-hg-text">{cmsSubheading}</p>}
              <span className="store-hg-cta">
                {t("hero.shopNow")}
                <FiArrowRight size={16} aria-hidden="true" />
              </span>
            </div>
          )}
        </Link>
      ) : (
        <Link href="/store/category" className="store-hg-main">
          <Image
            src="/store/images/discount-bg.png"
            alt=""
            fill
            priority
            sizes="(max-width: 900px) 100vw, 66vw"
            className="store-hg-bg"
          />
          <div className="store-hg-copy">
            <span className="store-hg-tag">{t("home.heroTag")}</span>
            <h1 className="store-hg-title">{t("home.heroTitle")}</h1>
            <p className="store-hg-text">{t("home.heroCopy")}</p>
            <span className="store-hg-cta">
              {t("hero.shopNow")}
              <FiArrowRight size={16} aria-hidden="true" />
            </span>
          </div>
          <Image
            src="/store/images/product-elegant-oud-hero.png"
            alt={localize("Elegant Oud")}
            width={420}
            height={480}
            priority
            className="store-hg-product"
            sizes="(max-width: 640px) 40vw, 30vw"
          />
        </Link>
      )}

      <Link href="/store/category" className="store-hg-side is-dark">
        <div className="store-hg-side-copy">
          <span className="store-hg-tag is-red">
            <FiZap size={13} aria-hidden="true" />
            {t("deal.title")}
          </span>
          <h2>{t("home.sideFlashCopy", { amount: formatPrice(120) })}</h2>
          <span className="store-hg-link">
            {t("hero.shopNow")}
            <FiArrowRight size={14} aria-hidden="true" />
          </span>
        </div>
        <Image
          src="/store/images/promo-perfumes-bottle.png"
          alt={localize("Mid Night")}
          width={200}
          height={290}
          className="store-hg-side-img"
        />
      </Link>

      <Link href="/store/category" className="store-hg-side is-sand">
        <Image src="/store/images/promo-bakhoor-bg.png" alt="" fill sizes="33vw" className="store-hg-bg" />
        <div className="store-hg-side-copy">
          <h2>{t("home.sideBakhoorTitle")}</h2>
          <p>{t("home.sideBakhoorCopy")}</p>
        </div>
        <Image
          src="/store/images/promo-bakhoor-jar.png"
          alt={localize("Royal Oud Bakhoor")}
          width={220}
          height={220}
          className="store-hg-side-img"
        />
      </Link>
    </section>
  );
};

export default HeroGrid;
