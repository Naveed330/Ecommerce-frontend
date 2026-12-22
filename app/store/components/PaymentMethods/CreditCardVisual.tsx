"use client";

import { useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import "./CreditCardVisual.css";

interface CreditCardVisualProps {
  number?: string;
  holder?: string;
  expiry?: string;
  cvv?: string;
  brand?: "Visa" | "MC" | "Card";
  flipped?: boolean;
  /** Follows the pointer with a subtle 3D tilt. */
  interactive?: boolean;
  holderLabel?: string;
  expiresLabel?: string;
}

const maskedNumber = (value: string) => {
  const digits = value.replace(/[^\d•]/g, "").slice(0, 16).padEnd(16, "•");
  return digits.match(/.{1,4}/g) ?? [];
};

const BrandMark = ({ brand }: { brand: CreditCardVisualProps["brand"] }) => {
  if (brand === "Visa") return <span className="store-cc-brand is-visa">VISA</span>;
  if (brand === "MC")
    return (
      <span className="store-cc-brand is-mc" aria-label="Mastercard">
        <span />
        <span />
      </span>
    );
  return <span className="store-cc-brand is-generic">StyleVora</span>;
};

// Purely presentational card that mirrors what the shopper types, flipping to show the CVV.
const CreditCardVisual = ({
  number = "",
  holder = "",
  expiry = "",
  cvv = "",
  brand = "Card",
  flipped = false,
  interactive = false,
  holderLabel = "CARD HOLDER",
  expiresLabel = "EXPIRES",
}: CreditCardVisualProps) => {
  const ref = useRef<HTMLDivElement>(null);

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!interactive || event.pointerType !== "mouse" || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    ref.current.style.setProperty("--tilt-x", `${(-y * 14).toFixed(2)}deg`);
    ref.current.style.setProperty("--tilt-y", `${(x * 18).toFixed(2)}deg`);
    ref.current.style.setProperty("--glare-x", `${((x + 0.5) * 100).toFixed(1)}%`);
  };

  const onPointerLeave = () => {
    ref.current?.style.removeProperty("--tilt-x");
    ref.current?.style.removeProperty("--tilt-y");
    ref.current?.style.removeProperty("--glare-x");
  };

  return (
    <div
      ref={ref}
      className={`store-cc is-${brand.toLowerCase()}${flipped ? " is-flipped" : ""}${
        interactive ? " is-interactive" : ""
      }`}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      aria-hidden="true"
    >
      <div className="store-cc-inner">
        <div className="store-cc-face is-front">
          <span className="store-cc-glare" />
          <div className="store-cc-top">
            <span className="store-cc-chip" />
            <span className="store-cc-wave">
              <span />
              <span />
              <span />
            </span>
          </div>
          <div className="store-cc-number">
            {maskedNumber(number).map((group, index) => (
              <span key={index}>{group}</span>
            ))}
          </div>
          <div className="store-cc-bottom">
            <div className="store-cc-field is-holder">
              <span>{holderLabel}</span>
              <strong>{holder.trim() || "YOUR NAME"}</strong>
            </div>
            <div className="store-cc-field">
              <span>{expiresLabel}</span>
              <strong>{expiry.replace(/\s/g, "") || "MM/YY"}</strong>
            </div>
            <BrandMark brand={brand} />
          </div>
        </div>
        <div className="store-cc-face is-back">
          <span className="store-cc-stripe" />
          <div className="store-cc-signature">
            <span>{cvv ? "•".repeat(cvv.length) : "CVV"}</span>
          </div>
          <BrandMark brand={brand} />
        </div>
      </div>
    </div>
  );
};

export default CreditCardVisual;
