"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocale, type TranslationKey } from "@/app/store/locale/LocaleContext";
import "./PromoDuo.css";

export interface PromoDuoItem {
    key: string;
    title: string;
    copy: string;
    bg?: string | null;
    product?: string | null;
    href?: string;
    buttonLabel?: string;
    /** CMS media lives on the API host, so it's rendered with a plain <img>. */
    isCms?: boolean;
}

const DEFAULT_PROMOS: PromoDuoItem[] = [
    {
        key: "perfumes",
        title: "Arabic Perfumes",
        copy: "Pure, alcohol-free compositions rooted in Indian tradition and depth",
        bg: "/store/images/promo-perfumes-bg.png",
        product: "/store/images/promo-perfumes-bottle.png",
    },
    {
        key: "bakhoor",
        title: "Arabic Bakhoor",
        copy: "Rich Arabian incense with warmth, depth, and timeless elegance.",
        bg: "/store/images/promo-bakhoor-bg.png",
        product: "/store/images/promo-bakhoor-jar.png",
    },
];

// Maps the default promo keys to their translation entries; CMS-provided promos render as-is.
const TRANSLATION_KEYS: Record<string, { title: TranslationKey; copy: TranslationKey }> = {
    perfumes: { title: "promo.perfumes.title", copy: "promo.perfumes.copy" },
    bakhoor: { title: "promo.bakhoor.title", copy: "promo.bakhoor.copy" },
};

interface PromoDuoProps {
    promos?: PromoDuoItem[];
}

const PromoDuo = ({ promos = DEFAULT_PROMOS }: PromoDuoProps) => {
    const { t } = useLocale();

    return (
        <section className="store-section store-promo-duo">
            {promos.map((promo) => {
                const translationKeys = promo.isCms ? undefined : TRANSLATION_KEYS[promo.key];
                const title = translationKeys ? t(translationKeys.title) : promo.title;
                const copy = translationKeys ? t(translationKeys.copy) : promo.copy;
                const buttonLabel = promo.buttonLabel || t("promo.shopNow");
                return (
                    <Link key={promo.key} href={promo.href || "/"} className="store-promo-card">
                        {promo.bg &&
                            (promo.isCms ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={promo.bg} alt="" className="store-promo-bg store-cms-fill" />
                            ) : (
                                <Image src={promo.bg} alt="" fill className="store-promo-bg" sizes="(max-width: 900px) 100vw, 628px" />
                            ))}
                        {promo.product &&
                            (promo.isCms ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={promo.product} alt={title} className="store-promo-product" />
                            ) : (
                                <Image
                                    src={promo.product}
                                    alt={title}
                                    width={210}
                                    height={295}
                                    className="store-promo-product"
                                />
                            ))}
                        <div className="store-promo-copy">
                            {title && <h3 className="store-promo-title">{title}</h3>}
                            {copy && <p>{copy}</p>}
                            <span className="store-outline-btn">{buttonLabel}</span>
                        </div>
                    </Link>
                );
            })}
        </section>
    );
};

export default PromoDuo;
export { DEFAULT_PROMOS };
