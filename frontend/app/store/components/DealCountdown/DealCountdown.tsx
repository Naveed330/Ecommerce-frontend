"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FiArrowRight, FiZap } from "react-icons/fi";
import { useLocale, type TranslationKey } from "@/app/store/locale/LocaleContext";
import type { Product } from "../ProductSection/ProductCard";
import ProductCarousel from "../ProductCarousel/ProductCarousel";
import ProductSection from "../ProductSection/ProductSection";
import { useSaleNow } from "../../lib/useSaleClock";
import { activeSaleProduct, saleDeadlines } from "../../lib/saleProducts";
import SaleTimer from "../SaleTimer/SaleTimer";
import "./DealCountdown.css";

const splitRemaining = (ms: number) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    mins: Math.floor((total % 3600) / 60),
    secs: total % 60,
  };
};

const UNITS: { key: "days" | "hours" | "mins" | "secs"; label: TranslationKey }[] = [
  { key: "days", label: "deal.days" },
  { key: "hours", label: "deal.hours" },
  { key: "mins", label: "deal.mins" },
  { key: "secs", label: "deal.secs" },
];

interface DealCountdownProps {
  products: Product[];
  title?: string;
  subtitle?: string;
  /** Optional deadline set by the admin. */
  endsAt?: string | null;
  viewAllHref?: string;
}

const DealCountdown = ({ products, title, subtitle, endsAt, viewAllHref }: DealCountdownProps) => {
  const { t } = useLocale();
  const [remaining, setRemaining] = useState<ReturnType<typeof splitRemaining> | null>(null);
  const [expired, setExpired] = useState(false);
  const now = useSaleNow(saleDeadlines(products));
  const mappedProducts = products.map((product) => ({ product, saleProduct: activeSaleProduct(product, now) }));
  const liveProducts = mappedProducts.flatMap(({ saleProduct }) => (saleProduct ? [saleProduct] : []));
  const regularProducts = mappedProducts.filter(({ saleProduct }) => !saleProduct).map(({ product }) => product);
  const showDeal = !(endsAt && expired) && liveProducts.length > 0;
  const fallbackProducts = showDeal ? regularProducts : products;
  const nextDeadline = liveProducts.map((product) => product.saleEndsAt).filter((date): date is string => Boolean(date))
    .sort((a, b) => Date.parse(a) - Date.parse(b))[0];

  useEffect(() => {
    const fixedEnd = endsAt ? new Date(endsAt).getTime() : NaN;
    if (!Number.isFinite(fixedEnd)) return undefined;
    const tick = () => {
      const ms = fixedEnd - Date.now();
      setExpired(ms <= 0);
      setRemaining(splitRemaining(ms));
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [endsAt]);

  const heading = title || t("deal.title");
  if (!showDeal && !fallbackProducts.length) return null;

  return (
    <>
      {showDeal && (
        <section className="store-section store-deal">
          <div className="store-deal-bar">
            <div className="store-deal-heading">
              <span className="store-deal-bolt" aria-hidden="true">
                <FiZap size={20} />
              </span>
              <div>
                <h2 className="store-deal-title">{heading}</h2>
                <p className="store-deal-copy">{subtitle || t("deal.copy")}</p>
              </div>
            </div>

            {endsAt && remaining && <div className="store-deal-countdown">
              <span className="store-deal-ends">{t("deal.endsIn")}</span>
              <div className="store-deal-timer" role="timer" aria-live="off">
                {UNITS.map(({ key, label }) => {
                  const value = remaining ? String(remaining[key]).padStart(2, "0") : "--";
                  return (
                    <div className="store-deal-unit" key={key}>
                      <span className="store-deal-value">
                        <span key={value}>{value}</span>
                      </span>
                      <span className="store-deal-label">{t(label)}</span>
                    </div>
                  );
                })}
              </div>
            </div>}
            {!endsAt && nextDeadline && <SaleTimer endsAt={nextDeadline} nextOffer />}

            <Link href={viewAllHref || "/store/sale"} className="store-deal-cta">
              {t("section.viewAll")}
              <FiArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <ProductCarousel products={liveProducts} ariaLabel={heading} autoplayMs={4500} />
        </section>
      )}
      {fallbackProducts.length > 0 && (
        <ProductSection
          title={showDeal ? t("category.allProducts") : heading}
          subtitle={showDeal ? undefined : subtitle}
          products={fallbackProducts}
          viewAllHref={viewAllHref}
        />
      )}
    </>
  );
};

export default DealCountdown;
