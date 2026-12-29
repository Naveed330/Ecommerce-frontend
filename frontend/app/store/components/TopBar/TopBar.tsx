"use client";

import { FiChevronDown, FiGift, FiGlobe } from "react-icons/fi";
import { useLocale, type Currency, type Language } from "@/app/store/locale/LocaleContext";
import "./TopBar.css";

const currencies: Currency[] = ["AED", "USD"];
const languages: Record<Language, string> = { en: "English", ar: "العربية" };

export default function TopBar() {
  const { currency, setCurrency, language, setLanguage, t, formatPrice } = useLocale();
  const promo = { amount: formatPrice(1000) };

  return (
    <div className="store-topbar">
      <div className="store-topbar-inner">
        <label className="store-topbar-selector">
          <span aria-hidden="true" className="store-topbar-symbol">
            {currency === "AED" ? "د.إ" : "$"}
          </span>
          <bdi aria-hidden="true">{currency}</bdi>
          <FiChevronDown size={14} aria-hidden="true" />
          <select
            aria-label={t("topbar.currency")}
            value={currency}
            onChange={event => setCurrency(event.target.value as Currency)}
          >
            {currencies.map(code => <option key={code} value={code}>{code}</option>)}
          </select>
        </label>

        <p className="store-topbar-message">
          <FiGift size={16} aria-hidden="true" />
          <span>{t("topbar.promo", promo)}</span>
          <span className="store-topbar-short">{t("topbar.shortPromo", promo)}</span>
        </p>

        <label className="store-topbar-selector">
          <FiGlobe size={16} aria-hidden="true" />
          <span aria-hidden="true" lang={language}>{languages[language]}</span>
          <bdi className="store-topbar-short" aria-hidden="true">{language.toUpperCase()}</bdi>
          <FiChevronDown size={14} aria-hidden="true" />
          <select
            aria-label={t("topbar.language")}
            value={language}
            onChange={event => setLanguage(event.target.value as Language)}
          >
            {Object.entries(languages).map(([code, name]) => (
              <option key={code} value={code} lang={code}>{name}</option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}
