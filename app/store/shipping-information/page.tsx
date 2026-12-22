"use client";

import { useState } from "react";
import Link from "next/link";
import { FiArrowRight, FiChevronRight, FiClock, FiGift, FiMapPin, FiMessageCircle, FiPackage, FiRotateCcw, FiTruck } from "react-icons/fi";
import { FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_FEE } from "@/app/redux/slices/storeCartSlice";
import { GOVERNMENTS } from "../checkout/checkoutData";
import { useLocale } from "../locale/LocaleContext";
import "./Shipping.css";

export default function ShippingInformationPage() {
  const { t, formatPrice } = useLocale();
  const [city, setCity] = useState("");
  const areas = GOVERNMENTS[city] ?? [];

  return (
    <section className="shipping-page">
      <nav className="shipping-trail" aria-label={t("help.shipping")}>
        <Link href="/">{t("common.home")}</Link>
        <FiChevronRight aria-hidden="true" />
        <span aria-current="page">{t("help.shipping")}</span>
      </nav>
      <h1>{t("help.shipping")}</h1>
      <div className="shipping-layout">
        <section className="shipping-rates">
          <div>
            <span className="shipping-icon"><FiTruck aria-hidden="true" /></span>
            <div>
              <h2>{t("shipping.standard")}</h2>
              <p>{t("shipping.feeNote")}</p>
            </div>
            <bdi>{formatPrice(STANDARD_SHIPPING_FEE)}</bdi>
          </div>
          <div>
            <span className="shipping-icon"><FiGift aria-hidden="true" /></span>
            <div>
              <h2>{t("product.freeDelivery")}</h2>
              <p>{t("shipping.freeNote", { amount: formatPrice(FREE_SHIPPING_THRESHOLD) })}</p>
            </div>
            <bdi>{t("summary.free")}</bdi>
          </div>
        </section>

        <aside className="shipping-estimate">
          <h2><FiClock aria-hidden="true" />{t("shipping.estimate")}</h2>
          <p>{t("shipping.window")}</p>
          <Link href="/store/orders">{t("orders.trackTitle")}<FiArrowRight aria-hidden="true" /></Link>
        </aside>
      </div>

      <section className="shipping-coverage">
        <div>
          <h2><FiMapPin aria-hidden="true" />{t("shipping.areas")}</h2>
          <p>{t("shipping.chooseCity")}</p>
        </div>
        <label>
          {t("checkout.government")}
          <select value={city} onChange={(event) => setCity(event.target.value)}>
            <option value="">{t("checkout.selectGovernment")}</option>
            {Object.keys(GOVERNMENTS).map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </label>
        <div className="shipping-results" aria-live="polite">
          {areas.length > 0 && (
            <ul aria-label={t("shipping.areas")}>
              {areas.map((area) => <li key={area} dir="auto">{area}</li>)}
            </ul>
          )}
        </div>
      </section>

      <h2>{t("contact.quickHelp")}</h2>
      <nav className="shipping-links" aria-label={t("contact.quickHelp")}>
        <Link href="/store/orders"><FiPackage aria-hidden="true" />{t("help.orders")}<FiChevronRight aria-hidden="true" /></Link>
        <Link href="/store/returns-cancellations"><FiRotateCcw aria-hidden="true" />{t("help.returns")}<FiChevronRight aria-hidden="true" /></Link>
        <Link href="/store/contact"><FiMessageCircle aria-hidden="true" />{t("help.contact")}<FiChevronRight aria-hidden="true" /></Link>
      </nav>
    </section>
  );
}
