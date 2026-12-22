"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocale } from "@/app/store/locale/LocaleContext";
import "./GiftBanner.css";

interface GiftBannerProps {
    heading?: string;
    subtext?: string;
    buttonText?: string;
}

const GiftBanner = ({ heading, subtext, buttonText }: GiftBannerProps) => {
    const { t, formatPrice } = useLocale();

    return (
        <section className="store-section store-gift">
            <div className="store-gift-copy">
                <h2>{heading ?? t("gift.heading")}</h2>
                <p>{subtext ?? t("gift.subtext", { amount: formatPrice(1000) })}</p>
                <Link href="/" className="store-outline-btn">
                    {buttonText ?? t("gift.button")}
                </Link>
            </div>
            <div className="store-gift-media">
                <Image src="/store/images/gift-bg.png" alt="" fill className="store-gift-bg" sizes="(max-width: 900px) 100vw, 666px" />
                <Image
                    src="/store/images/gift-card.png"
                    alt="Oudwood Boutique gift certificate"
                    width={154}
                    height={126}
                    className="store-gift-card"
                />
            </div>
        </section>
    );
};

export default GiftBanner;
