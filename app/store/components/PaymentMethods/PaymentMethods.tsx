"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import { FiLock } from "react-icons/fi";
import { useLocale, type TranslationKey } from "@/app/store/locale/LocaleContext";
import CreditCardVisual from "./CreditCardVisual";
import "./PaymentMethods.css";

// Card and wallet payments use Stripe; cash is collected on delivery.
const METHODS: { id: string; title: TranslationKey; note: TranslationKey; logo: ReactNode }[] = [
  {
    id: "card",
    title: "payments.card",
    note: "payments.cardNote",
    logo: (
      <span className="store-paym-logo-row">
        <Image src="/store/icons/payment-visa.svg" alt="Visa" width={39} height={26} />
        <span className="store-paym-mc">
          <Image src="/store/icons/payment-mastercard.svg" alt="" width={39} height={26} />
          <Image src="/store/icons/payment-mastercard-logo.svg" alt="Mastercard" width={24} height={15} />
        </span>
      </span>
    ),
  },
  {
    id: "tabby",
    title: "checkout.methodTabby",
    note: "checkout.methodTabbyNote",
    logo: <Image src="/store/icons/payment-tabby.svg" alt="" width={62} height={25} />,
  },
  {
    id: "tamara",
    title: "checkout.methodTamara",
    note: "checkout.methodTamaraNote",
    logo: <Image src="/store/icons/payment-tamara.svg" alt="" width={60} height={9} />,
  },
  {
    id: "paypal",
    title: "checkout.methodPaypal",
    note: "checkout.methodPaypalNote",
    logo: <Image src="/store/checkout/method-paypal.svg" alt="" width={20} height={24} />,
  },
  {
    id: "cod",
    title: "payments.cash",
    note: "payments.cashNote",
    logo: (
      <span className="store-paym-glyph">
        <Image src="/store/checkout/method-cash.svg" alt="" width={26} height={26} />
      </span>
    ),
  },
];

const PaymentMethods = ({ title, subtitle }: { title?: string; subtitle?: string }) => {
  const { t } = useLocale();

  return (
    <section className="store-paym">
      <div className="store-section store-paym-inner">
        <div className="store-paym-intro">
          <span className="store-paym-eyebrow">{t("payments.eyebrow")}</span>
          <h2 className="store-paym-title">{title || t("payments.title")}</h2>
          <p className="store-paym-sub">{subtitle || t("payments.sub")}</p>

          <div className="store-paym-card-stage">
            <span className="store-paym-card-shadow" aria-hidden="true" />
            <div className="store-paym-card-float">
              <CreditCardVisual
                interactive
                number="4532 8820 1946 8123"
                holder="StyleVora Member"
                expiry="08/29"
                brand="Card"
                holderLabel={t("checkout.cardPreviewHolder")}
                expiresLabel={t("checkout.cardPreviewExpires")}
              />
            </div>
          </div>

        </div>

        <ul className="store-paym-grid">
          {METHODS.map((method) => (
            <li key={method.id} className="store-paym-tile">
              <span className="store-paym-tile-logo">{method.logo}</span>
              <span className="store-paym-tile-title">{t(method.title)}</span>
              <span className="store-paym-tile-note">{t(method.note)}</span>
              <FiLock className="store-paym-tile-lock" size={14} aria-hidden="true" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default PaymentMethods;
