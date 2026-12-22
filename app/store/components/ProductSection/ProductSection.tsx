"use client";

import Link from "next/link";
import { FiArrowRight } from "react-icons/fi";
import ProductCard, { type Product } from "./ProductCard";
import ProductCarousel from "../ProductCarousel/ProductCarousel";
import { useLocale } from "@/app/store/locale/LocaleContext";
import "./ProductSection.css";

interface ProductSectionProps {
  title: string;
  titleIcon?: React.ReactNode;
  products: Product[];
  subtitle?: string;
  viewAllHref?: string;
  /** Sliders are the default; "grid" renders every product at once. */
  layout?: "carousel" | "grid";
  autoplayMs?: number;
  className?: string;
}

const ProductSection = ({
  title,
  titleIcon,
  products,
  subtitle,
  viewAllHref,
  layout = "carousel",
  autoplayMs,
  className,
}: ProductSectionProps) => {
  const { t } = useLocale();

  if (products.length === 0) return null;

  return (
    <section className={`store-section store-product-section${className ? ` ${className}` : ""}`}>
      <div className="store-section-head">
        <div className="store-section-head-copy">
          <h2 className="store-section-title">{titleIcon}{title}</h2>
          {subtitle && <p className="store-section-subtitle">{subtitle}</p>}
        </div>
        {viewAllHref && (
          <div className="store-section-head-actions">
            <Link href={viewAllHref} className="store-view-all" aria-label={`${t("section.viewAll")} — ${title}`}>
              <span>{t("section.viewAll")}</span>
              <FiArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>

      {layout === "grid" ? (
        <div className="store-product-grid">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <ProductCarousel products={products} ariaLabel={title} autoplayMs={autoplayMs} />
      )}
    </section>
  );
};

export default ProductSection;
