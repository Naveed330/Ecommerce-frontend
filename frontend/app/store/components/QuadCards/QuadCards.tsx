"use client";

import Link from "next/link";
import { FiArrowRight, FiImage } from "react-icons/fi";
import { useLocale } from "@/app/store/locale/LocaleContext";
import { useCarousel } from "../Carousel/useCarousel";
import { CarouselArrows, CarouselProgress } from "../Carousel/CarouselControls";
import "./QuadCards.css";

type Tile = { label: string; image?: string; href?: string };

export interface QuadCard {
  title: string;
  href: string;
  tiles: Tile[];
}

// Amazon-style row of category cards, each showing a 2×2 grid of picks and a "See more" link.
const QuadCards = ({ cards, title }: { cards: QuadCard[]; title?: string }) => {
  const { t } = useLocale();
  const carousel = useCarousel();

  return (
    <section className="store-section store-quad">
      {title && (
        <div className="store-section-head">
          <h2 className="store-section-title">{title}</h2>
        </div>
      )}
      <div className="store-carousel store-quad-carousel" {...carousel.containerProps}>
        {carousel.overflow && (
          <CarouselArrows
            variant="overlay"
            canPrev={carousel.canPrev}
            canNext={carousel.canNext}
            onPrev={carousel.prev}
            onNext={carousel.next}
          />
        )}
        <div
          className="store-carousel-track store-quad-track"
          role="region"
          aria-roledescription="carousel"
          aria-label={title || t("section.featuredCards")}
          {...carousel.trackProps}
        >
          {cards.map((card) => (
            <article className="store-quad-card" key={`${card.title}-${card.href}`}>
              <h3 className="store-quad-title">{card.title}</h3>
              <div className={`store-quad-grid${card.tiles.length === 1 ? " is-single" : ""}`}>
                {card.tiles.map((tile, index) => (
                  <Link key={`${tile.label}-${index}`} href={tile.href ?? card.href} className="store-quad-tile">
                    <span className="store-quad-media">
                      {tile.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={tile.image} alt="" loading="lazy" />
                      ) : <FiImage className="store-quad-placeholder" aria-hidden="true" />}
                    </span>
                    <span className="store-quad-label">{tile.label}</span>
                  </Link>
                ))}
              </div>
              <Link href={card.href} className="store-quad-more">
                {t("section.seeMore")}
                <FiArrowRight size={14} aria-hidden="true" />
              </Link>
            </article>
          ))}
        </div>
        {carousel.overflow && (
          <CarouselProgress progress={carousel.progress} visible={carousel.visible} />
        )}
      </div>
    </section>
  );
};

export default QuadCards;
