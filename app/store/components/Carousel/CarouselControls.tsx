"use client";

import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { useLocale } from "@/app/store/locale/LocaleContext";
import "./Carousel.css";

interface CarouselArrowsProps {
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  /** "inline" sits in a section header; "overlay" floats over the track edges. */
  variant?: "inline" | "overlay";
  tone?: "light" | "dark";
}

export function CarouselArrows({
  canPrev,
  canNext,
  onPrev,
  onNext,
  variant = "inline",
  tone = "light",
}: CarouselArrowsProps) {
  const { t } = useLocale();

  return (
    <div className={`store-carousel-arrows is-${variant} is-${tone}`}>
      <button
        type="button"
        className="store-carousel-arrow is-prev"
        onClick={onPrev}
        disabled={!canPrev}
        aria-label={t("slider.prev")}
      >
        <FiChevronLeft size={20} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="store-carousel-arrow is-next"
        onClick={onNext}
        disabled={!canNext}
        aria-label={t("slider.next")}
      >
        <FiChevronRight size={20} aria-hidden="true" />
      </button>
    </div>
  );
}

export function CarouselProgress({
  progress,
  visible,
  tone = "light",
}: {
  progress: number;
  visible: number;
  tone?: "light" | "dark";
}) {
  const thumb = Math.max(0.12, visible);
  return (
    <div className={`store-carousel-progress is-${tone}`} aria-hidden="true">
      <span
        style={{
          width: `${thumb * 100}%`,
          insetInlineStart: `${progress * (1 - thumb) * 100}%`,
        }}
      />
    </div>
  );
}

export function CarouselDots({
  pages,
  page,
  onSelect,
  tone = "light",
}: {
  pages: number;
  page: number;
  onSelect: (index: number) => void;
  tone?: "light" | "dark";
}) {
  if (pages < 2) return null;
  return (
    <div className={`store-carousel-dots is-${tone}`}>
      {Array.from({ length: pages }, (_, index) => (
        <button
          key={index}
          type="button"
          className={index === page ? "is-active" : undefined}
          aria-label={`${index + 1} / ${pages}`}
          aria-current={index === page ? "true" : undefined}
          onClick={() => onSelect(index)}
        />
      ))}
    </div>
  );
}
