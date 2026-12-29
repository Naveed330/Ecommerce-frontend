"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocale } from "@/app/store/locale/LocaleContext";
import "./DiscountBanner.css";

interface DiscountBannerProps {
  heading?: string;
  subtext?: string;
  buttonText?: string;
}

const DiscountBanner = ({ heading, subtext, buttonText }: DiscountBannerProps) => {
  const { t } = useLocale();

  return (
    <section className="store-discount">
      <Image
        src="/store/images/discount-bg.png"
        alt=""
        fill
        className="store-discount-bg"
        sizes="100vw"
      />

      <div className="store-discount-inner">
        <div className="store-discount-copy">
          <div className="store-discount-heading">
            <Image
              src="/store/images/discount-brush.svg"
              alt=""
              width={522}
              height={81}
              className="store-discount-brush"
              aria-hidden="true"
            />
            <h2>{heading ?? t("discount.heading")}</h2>
          </div>
          <p>{subtext ?? t("discount.subtext")}</p>
          <Link href="/" className="store-outline-btn">
            {buttonText ?? t("discount.button")}
          </Link>
        </div>

        <div className="store-discount-product">
          <Image
            src="/store/images/discount-product.png"
            alt="Oudwood Boutique Elegant Oud"
            width={286}
            height={319}
          />
        </div>
      </div>
    </section>
  );
};

export default DiscountBanner;