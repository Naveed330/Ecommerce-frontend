"use client";

import type { CSSProperties } from "react";
import ProductCard, { type Product } from "../ProductSection/ProductCard";
import { useCarousel } from "../Carousel/useCarousel";
import { CarouselArrows, CarouselProgress } from "../Carousel/CarouselControls";
import "../Carousel/Carousel.css";

interface ProductCarouselProps {
  products: Product[];
  ariaLabel: string;
  perView?: number;
  autoplayMs?: number;
  tone?: "light" | "dark";
}

const ProductCarousel = ({
  products,
  ariaLabel,
  perView = 5,
  autoplayMs,
  tone = "light",
}: ProductCarouselProps) => {
  const carousel = useCarousel({ autoplayMs, loop: true });

  return (
    <div
      className="store-carousel store-product-carousel"
      style={{ "--per-view": perView } as CSSProperties}
      {...carousel.containerProps}
    >
      <CarouselArrows
        variant="overlay"
        canPrev={carousel.canPrev}
        canNext={carousel.canNext}
        onPrev={carousel.prev}
        onNext={carousel.next}
      />

      <div
        className="store-carousel-track"
        role="region"
        aria-roledescription="carousel"
        aria-label={ariaLabel}
        {...carousel.trackProps}
      >
        {products.map((product) => (
          <div className="store-carousel-slide" key={product.id}>
            <ProductCard product={product} />
          </div>
        ))}
      </div>

      {carousel.overflow && (
        <CarouselProgress progress={carousel.progress} visible={carousel.visible} tone={tone} />
      )}
    </div>
  );
};

export default ProductCarousel;
