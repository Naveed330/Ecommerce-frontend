"use client";

import Image from "next/image";
import "./PaymentLogos.css";

interface PaymentLogosProps {
  /** "dark" lightens the "powered by" caption so it reads on dark backgrounds. */
  tone?: "light" | "dark";
  size?: "sm" | "md";
  className?: string;
  poweredByLabel?: string;
}

// Card and wallet brands accepted through Stripe, plus cash on delivery.
const PaymentLogos = ({
  tone = "light",
  size = "md",
  className,
  poweredByLabel = "Powered by",
}: PaymentLogosProps) => (
  <div className={`store-pay-logos is-${tone} is-${size}${className ? ` ${className}` : ""}`}>
    <span className="store-pay-logo">
      <Image src="/store/icons/payment-visa.svg" alt="Visa" width={39} height={26} />
    </span>
    <span className="store-pay-logo is-mastercard">
      <Image src="/store/icons/payment-mastercard.svg" alt="" width={39} height={26} />
      <Image
        src="/store/icons/payment-mastercard-logo.svg"
        alt="Mastercard"
        width={24}
        height={15}
        className="store-pay-logo-mark"
      />
    </span>
    <span className="store-pay-logo">
      <Image src="/store/icons/payment-applepay.svg" alt="Apple Pay" width={39} height={27} />
    </span>
    <span className="store-pay-logo">
      <Image src="/store/icons/payment-googlepay.svg" alt="Google Pay" width={48} height={27} />
    </span>
    <span className="store-pay-logo is-stripe">
      <span className="store-pay-logo-caption">{poweredByLabel}</span>
      <Image src="/store/icons/payment-stripe.svg" alt="Stripe" width={60} height={25} />
    </span>
    <span className="store-pay-logo is-cash">
      <Image src="/store/checkout/method-cash.svg" alt="Cash on Delivery" width={24} height={24} />
    </span>
  </div>
);

export default PaymentLogos;
