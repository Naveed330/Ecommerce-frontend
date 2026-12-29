"use client";

import Link from "next/link";
import { FiArrowRight, FiCalendar, FiChevronRight, FiCreditCard, FiHeadphones, FiPackage, FiSearch, FiTruck } from "react-icons/fi";
import { useLocale } from "../locale/LocaleContext";
import "./Returns.css";

const policies = [
  { icon: FiCalendar, title: "returns.window", copy: "returns.windowCopy" },
  { icon: FiPackage, title: "returns.condition", copy: "returns.conditionCopy" },
  { icon: FiCreditCard, title: "returns.refund", copy: "returns.refundCopy" },
] as const;

export default function ReturnsCancellationsPage() {
  const { t } = useLocale();

  return (
    <section className="returns-page">
      <nav className="returns-trail" aria-label={t("help.returns")}>
        <Link href="/">{t("common.home")}</Link>
        <FiChevronRight aria-hidden="true" />
        <span aria-current="page">{t("help.returns")}</span>
      </nav>
      <h1>{t("help.returns")}</h1>

      <div className="returns-layout">
        <ul className="returns-policy">
          {policies.map(({ icon: Icon, title, copy }) => (
            <li key={title}>
              <span className="returns-icon"><Icon aria-hidden="true" /></span>
              <div>
                <h2>{t(title)}</h2>
                <p>{t(copy)}</p>
              </div>
            </li>
          ))}
        </ul>
        <aside className="returns-support">
          <FiHeadphones aria-hidden="true" />
          <h2>{t("returns.start")}</h2>
          <p>{t("returns.startCopy")}</p>
          <Link href="/store/contact">
            {t("orders.contactSupport")} <FiArrowRight aria-hidden="true" />
          </Link>
        </aside>
      </div>

      <h2>{t("contact.quickHelp")}</h2>
      <nav className="returns-links" aria-label={t("contact.quickHelp")}>
        <Link href="/store/orders">
          <FiSearch aria-hidden="true" />{t("orders.trackTitle")}<FiChevronRight aria-hidden="true" />
        </Link>
        <Link href="/store/shipping-information">
          <FiTruck aria-hidden="true" />{t("help.shipping")}<FiChevronRight aria-hidden="true" />
        </Link>
      </nav>
    </section>
  );
}
