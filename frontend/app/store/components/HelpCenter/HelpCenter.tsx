"use client";

import Link from "next/link";
import Image from "next/image";
import { useLocale, type TranslationKey } from "@/app/store/locale/LocaleContext";
import "./HelpCenter.css";

// `active` is matched against the English label that each help page passes in.
const navItems: { href: string; label: string; key: TranslationKey }[] = [
    { href: "/store/contact", label: "Contact Us", key: "help.contact" },
    { href: "/store/shipping-information", label: "Shipping Information", key: "help.shipping" },
    { href: "/store/orders", label: "Orders", key: "help.orders" },
    { href: "/store/returns-cancellations", label: "Returns & Cancellations", key: "help.returns" },
];

export default function HelpCenter({
    active,
    children,
}: {
    active: string;
    children: React.ReactNode;
}) {
    const { t } = useLocale();

    return (
        <section className="store-page-section">
            <div className="store-help-layout">
                <aside className="store-help-sidebar">
                    <Link href="/" className="store-help-back">
                        <Image src="/store/icons/nav-arrow-left.svg" alt="" width={16} height={16} />
                        {t("help.backHome")}
                    </Link>

                    <nav className="store-help-nav">
                        {navItems.map((item) => (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={item.label === active ? "is-active" : undefined}
                            >
                                {t(item.key)}
                            </Link>
                        ))}
                    </nav>

                    <div className="store-help-question-card">
                        <h3>{t("help.questionTitle")}</h3>
                        <p>{t("help.questionCopy")}</p>
                        <Link href="/store/contact" className="store-solid-btn">
                            {t("help.contact")}
                        </Link>
                    </div>
                </aside>

                <div className="store-help-content">{children}</div>
            </div>
        </section>
    );
}
