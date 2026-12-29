"use client";

import Link from "next/link";
import { FiArrowUpRight, FiChevronRight, FiClock, FiGlobe, FiMail, FiPackage, FiPhone, FiRotateCcw, FiTruck } from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa";
import { useLocale } from "../locale/LocaleContext";
import "./Contact.css";

const email = "mahmoud.ghanem@gmail.com";
const phone = "971507314027";
const displayPhone = "+971 50 731 4027";

const resources = [
  { href: "/store/orders", label: "orders.trackTitle", icon: FiPackage },
  { href: "/store/shipping-information", label: "help.shipping", icon: FiTruck },
  { href: "/store/returns-cancellations", label: "help.returns", icon: FiRotateCcw },
] as const;

export default function ContactUsPage() {
  const { t } = useLocale();
  const channels = [
    { name: t("contact.chat"), value: displayPhone, href: `https://wa.me/${phone}`, icon: FaWhatsapp, external: true },
    { name: t("contact.call"), value: displayPhone, href: `tel:+${phone}`, icon: FiPhone },
    { name: t("contact.email"), value: email, href: `mailto:${email}`, icon: FiMail },
  ];

  return (
    <section className="contact-page">
      <nav className="contact-trail" aria-label={t("help.contact")}>
        <Link href="/">{t("common.home")}</Link>
        <FiChevronRight aria-hidden="true" />
        <span aria-current="page">{t("help.contact")}</span>
      </nav>
      <h1>{t("help.contact")}</h1>
      <p className="contact-intro">{t("contact.intro")}</p>

      <div className="contact-layout">
        <div className="contact-channels">
          {channels.map(({ name, value, href, icon: Icon, external }) => (
            <a key={href} href={href} target={external ? "_blank" : undefined}
              rel={external ? "noopener noreferrer" : undefined}>
              <span className="contact-icon"><Icon aria-hidden="true" /></span>
              <span>
                <strong>{name}</strong>
                <bdi dir="ltr">{value}</bdi>
              </span>
              <FiArrowUpRight aria-hidden="true" />
            </a>
          ))}
        </div>

        <aside className="contact-info">
          <div>
            <h2><FiClock aria-hidden="true" />{t("contact.hours")}</h2>
            <p>{t("contact.weekdays")}</p>
            <p>{t("contact.time")}</p>
          </div>
          <div>
            <h2><FiGlobe aria-hidden="true" />{t("contact.branches")}</h2>
            <ul>
              <li>{t("contact.uae")}</li>
              <li>{t("contact.china")}</li>
              <li>{t("contact.russia")}</li>
            </ul>
          </div>
        </aside>
      </div>

      <h2>{t("contact.quickHelp")}</h2>
      <nav className="contact-resources" aria-label={t("contact.quickHelp")}>
        {resources.map(({ href, label, icon: Icon }) => (
          <Link href={href} key={href}>
            <Icon aria-hidden="true" />
            {t(label)}
            <FiChevronRight aria-hidden="true" />
          </Link>
        ))}
      </nav>
    </section>
  );
}
