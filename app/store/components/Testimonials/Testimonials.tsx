"use client";

import type { CSSProperties } from "react";
import { FiCheckCircle } from "react-icons/fi";
import { useLocale } from "@/app/store/locale/LocaleContext";
import { useCarousel } from "../Carousel/useCarousel";
import { CarouselArrows, CarouselDots } from "../Carousel/CarouselControls";
import { RatingStars } from "../ProductSection/ProductCard";
import "../Carousel/Carousel.css";
import "./Testimonials.css";

type Bilingual = { en: string; ar: string };

const REVIEWS: { id: string; name: Bilingual; city: Bilingual; rating: number; product: string; text: Bilingual }[] = [
  {
    id: "r1",
    name: { en: "Mahmoud G.", ar: "محمود غ." },
    city: { en: "Dubai", ar: "دبي" },
    rating: 5,
    product: "Elegant Oud",
    text: {
      en: "Absolutely stunning. The oud is rich and smooth, and it lasts all day — I get compliments every time I wear it.",
      ar: "رائع جداً. العود غني وناعم ويدوم طوال اليوم — أتلقى المديح في كل مرة أضعه فيها.",
    },
  },
  {
    id: "r2",
    name: { en: "Sara A.", ar: "سارة أ." },
    city: { en: "Abu Dhabi", ar: "أبوظبي" },
    rating: 5,
    product: "Mid Night",
    text: {
      en: "Mid Night is my new signature scent. Elegant packaging, fast delivery and the fragrance is pure luxury.",
      ar: "منتصف الليل أصبح عطري المفضل. تغليف أنيق وتوصيل سريع والرائحة فخامة خالصة.",
    },
  },
  {
    id: "r3",
    name: { en: "Omar K.", ar: "عمر ك." },
    city: { en: "Sharjah", ar: "الشارقة" },
    rating: 4.5,
    product: "Royal Oud Bakhoor",
    text: {
      en: "The bakhoor fills the whole majlis with a warm, beautiful aroma. Authentic quality, just like the old souq.",
      ar: "البخور يملأ المجلس برائحة دافئة وجميلة. جودة أصلية تماماً مثل السوق القديم.",
    },
  },
  {
    id: "r4",
    name: { en: "Layla M.", ar: "ليلى م." },
    city: { en: "Al Ain", ar: "العين" },
    rating: 5,
    product: "Signature Trio",
    text: {
      en: "Bought the trio as a gift and ended up keeping one for myself. Beautifully wrapped and arrived next day.",
      ar: "اشتريت الثلاثية كهدية واحتفظت بواحدة لنفسي. تغليف جميل ووصلت في اليوم التالي.",
    },
  },
  {
    id: "r5",
    name: { en: "Ahmed R.", ar: "أحمد ر." },
    city: { en: "Ajman", ar: "عجمان" },
    rating: 4.5,
    product: "Mood Air Freshener",
    text: {
      en: "Perfect for the home — a few sprays and the room smells like a five-star hotel lobby. Will reorder.",
      ar: "مثالي للمنزل — بضع رشات وتصبح الغرفة كردهة فندق خمس نجوم. سأطلبه مجدداً.",
    },
  },
];

export interface TestimonialReview {
  id: string;
  name: string;
  city?: string;
  rating: number;
  product?: string;
  text: string;
}

const initials = (name: string) =>
  name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2);

interface TestimonialsProps {
  title?: string;
  subtitle?: string;
  reviews?: TestimonialReview[];
}

const Testimonials = ({ title, subtitle, reviews: cmsReviews }: TestimonialsProps) => {
  const { t, localize, language } = useLocale();
  const carousel = useCarousel({ autoplayMs: 5000, loop: true });

  const reviews: TestimonialReview[] = cmsReviews?.length
    ? cmsReviews
    : REVIEWS.map((review) => ({
        id: review.id,
        name: review.name[language],
        city: review.city[language],
        rating: review.rating,
        product: localize(review.product),
        text: review.text[language],
      }));
  const heading = title || t("testimonials.title");
  const averageRating = reviews.length
    ? Math.round((reviews.reduce((sum, review) => sum + (review.rating || 0), 0) / reviews.length) * 10) / 10
    : 4.9;

  return (
    <section className="store-testimonials">
      <div className="store-section">
        <div className="store-section-head">
          <div className="store-section-head-copy">
            <h2 className="store-section-title">{heading}</h2>
            <p className="store-section-subtitle store-testimonials-score">
              <RatingStars rating={cmsReviews?.length ? averageRating : 4.9} size={15} />
              {subtitle || t("testimonials.sub")}
            </p>
          </div>
          <div className="store-section-head-actions">
            <CarouselArrows canPrev canNext onPrev={carousel.prev} onNext={carousel.next} />
          </div>
        </div>

        <div
          className="store-carousel"
          style={{ "--per-view": 3, "--per-view-mobile": 1.15 } as CSSProperties}
          {...carousel.containerProps}
        >
          <div
            className="store-carousel-track"
            role="region"
            aria-roledescription="carousel"
            aria-label={heading}
            {...carousel.trackProps}
          >
            {reviews.map((review) => (
              <figure className="store-testimonial" key={review.id}>
                <span className="store-testimonial-quote" aria-hidden="true">
                  “
                </span>
                <RatingStars rating={review.rating} size={16} />
                <blockquote>{review.text}</blockquote>
                <figcaption>
                  <span className="store-testimonial-avatar">{initials(review.name)}</span>
                  <span className="store-testimonial-meta">
                    <strong>{review.name}</strong>
                    <span>{[review.city, review.product].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="store-testimonial-verified">
                    <FiCheckCircle size={13} aria-hidden="true" />
                    {t("testimonials.verified")}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
          <CarouselDots pages={carousel.pages} page={carousel.page} onSelect={carousel.scrollToPage} />
        </div>
      </div>
    </section>
  );
};

export default Testimonials;
