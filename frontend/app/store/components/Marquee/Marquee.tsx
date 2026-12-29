"use client";

import { useLocale, type TranslationKey } from "@/app/store/locale/LocaleContext";
import "./Marquee.css";

const ITEMS: TranslationKey[] = [
  "marquee.freeShipping",
  "marquee.genuine",
  "marquee.stripe",
  "marquee.cod",
  "marquee.returns",
  "marquee.gift",
];

// Infinite scrolling announcement band. The list is rendered twice so the -50% loop is seamless.
const Marquee = () => {
  const { t, formatPrice } = useLocale();
  const labels = ITEMS.map((key) => t(key, { amount: formatPrice(300) }));

  return (
    <div className="store-marquee" aria-label={labels.join(" · ")} role="note">
      <div className="store-marquee-track" aria-hidden="true">
        {[0, 1].map((copy) => (
          <div className="store-marquee-group" key={copy}>
            {labels.map((label) => (
              <span className="store-marquee-item" key={label}>
                <span className="store-marquee-star">✦</span>
                {label}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};

export default Marquee;
