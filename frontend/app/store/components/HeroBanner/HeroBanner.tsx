"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import "./HeroBanner.css";
import FallbackHero from "./FallbackHero";
import { RootState } from "@/app/redux/store";
import { useSelector } from "react-redux";
import type {
  HeroSectionEntry,
  HeroVideo,
} from "@/app/redux/slices/getPublicSlice";
import {
  getHeroEntryImageUrl,
} from "@/app/redux/slices/getPublicSlice";

const FALLBACK_ALT = "Oudwood Boutique — ليالي ساحرة من منتصف الليل";
const SLIDE_INTERVAL_MS = 6000;

interface HeroSlide {
  id: string;
  src: string;
  heading?: string;
  subheading?: string;
}

const useHeroSlideshow = (slideCount: number) => {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (slideCount < 2) return undefined;

    const timer = window.setInterval(() => {
      setActiveIndex((previous) => (previous + 1) % slideCount);
    }, SLIDE_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [slideCount]);

  // Clamp instead of resetting via an effect, so a changing slide count (e.g. CMS content
  // reload) can never point at an out-of-range slide.
  const safeIndex = slideCount > 0 ? activeIndex % slideCount : 0;

  return [safeIndex, setActiveIndex] as const;
};

const HeroBanner = () => {
  const { publicData } = useSelector((state: RootState) => state.publicData);

  // The homepage video is a single, separate field — independent of the image slider.
  const heroVideo: HeroVideo | undefined = useMemo(
    () =>
      publicData
        .map((item) => item.homepage?.heroVideo)
        .find((video) => Boolean(video?.videoUrl)),
    [publicData],
  );

  // The API returns one heroSection array entry per uploaded slider image; use the first
  // store that actually has entries configured. Images and video are mutually exclusive,
  // so slider entries are ignored whenever a hero video is present.
  const heroEntries: HeroSectionEntry[] = useMemo(() => {
    if (heroVideo) return [];

    const entries = publicData
      .map((item) => item.homepage?.heroSection)
      .find((section) => Array.isArray(section) && section.length > 0);

    return entries ?? [];
  }, [publicData, heroVideo]);

  const imageSlides: HeroSlide[] = useMemo(
    () =>
      heroEntries
        .filter((entry) => Boolean(getHeroEntryImageUrl(entry)))
        .map((entry, index) => ({
          id: entry._id || `${getHeroEntryImageUrl(entry)}-${index}`,
          src: getHeroEntryImageUrl(entry) as string,
          heading: entry.heading?.trim(),
          subheading: entry.subheading?.trim(),
        })),
    [heroEntries],
  );

  const hasVideo = Boolean(heroVideo?.videoUrl);

  const hasMultipleImages = !hasVideo && imageSlides.length > 1;
  const hasSingleImage = !hasVideo && imageSlides.length === 1;

  const [activeSlide, setActiveSlide] = useHeroSlideshow(
    hasMultipleImages ? imageSlides.length : 0,
  );
  const activeImageSlide = imageSlides[activeSlide];
  const videoRef = useRef<HTMLVideoElement>(null);

  // Whichever media is currently shown (video, single image, or the active slide) drives
  // the overlaid heading/subheading — each hero entry carries its own copy.
  const activeHeading = hasVideo
    ? heroVideo?.heading?.trim()
    : activeImageSlide?.heading;
  const activeSubheading = hasVideo
    ? heroVideo?.subheading?.trim()
    : activeImageSlide?.subheading;

  // Autoplaying muted video is required for mobile browsers to allow playback without interaction.
  useEffect(() => {
    if (hasVideo) {
      videoRef.current?.play().catch(() => {
        // Ignore autoplay rejection (e.g. low-power mode); native controls still allow playback.
      });
    }
  }, [hasVideo, heroVideo]);

  // No CMS media configured yet — show the built-in campaign slider.
  if (!hasVideo && imageSlides.length === 0) {
    return <FallbackHero />;
  }

  return (
    <section className="store-hero">
      {hasVideo && heroVideo?.videoUrl && (
        <video
          ref={videoRef}
          className="store-hero-video"
          muted
          autoPlay
          loop
          playsInline
          aria-label={activeHeading || "Hero video"}
        >
          <source
            src={heroVideo.videoUrl}
            type={heroVideo.contentType || "video/mp4"}
          />
        </video>
      )}

      {hasSingleImage && activeImageSlide && (
        // CMS media is served from the API host, which isn't registered with next/image,
        // so plain <img> is used here (same convention as app/wearhouse/singlewearhouse).
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={activeImageSlide.src}
          alt={activeImageSlide.heading || FALLBACK_ALT}
          className="store-hero-img"
        />
      )}

      {hasMultipleImages &&
        imageSlides.map((slide, index) => (
          <div
            key={slide.id}
            className={`store-hero-slide ${index === activeSlide ? "is-active" : ""}`}
            aria-hidden={index !== activeSlide}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={slide.src}
              alt={slide.heading || `Hero slide ${index + 1}`}
              className="store-hero-img"
            />
          </div>
        ))}

      {(activeHeading || activeSubheading) && (
        <div className="store-hero-overlay">
          <div className="store-hero-copy">
            {activeHeading && (
              <h1 className="store-hero-heading">{activeHeading}</h1>
            )}
            {activeSubheading && (
              <p className="store-hero-subheading">{activeSubheading}</p>
            )}
          </div>
        </div>
      )}

      {hasMultipleImages && (
        <>
          <button
            type="button"
            className="store-hero-arrow is-prev"
            aria-label="Previous slide"
            onClick={() =>
              setActiveSlide((activeSlide - 1 + imageSlides.length) % imageSlides.length)
            }
          >
            <FiChevronLeft size={22} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="store-hero-arrow is-next"
            aria-label="Next slide"
            onClick={() => setActiveSlide((activeSlide + 1) % imageSlides.length)}
          >
            <FiChevronRight size={22} aria-hidden="true" />
          </button>
        </>
      )}

      {hasMultipleImages && (
        <div
          className="store-hero-dots"
          role="tablist"
          aria-label="Hero slides"
        >
          {imageSlides.map((slide, index) => (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={index === activeSlide}
              aria-label={`Show slide ${index + 1}`}
              className={`store-hero-dot ${index === activeSlide ? "is-active" : ""}`}
              onClick={() => setActiveSlide(index)}
            />
          ))}
        </div>
      )}
    </section>
  );
};

export default HeroBanner;
