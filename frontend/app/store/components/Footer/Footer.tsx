"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import BrandLogo from "@/app/commonComponents/brandLogo/BrandLogo";
import { useLocale } from "../../locale/LocaleContext";
import { useCategorySearch } from "../../lib/useCategorySearch";
import { fetchCollectionLinks, type StoreCollection } from "../../lib/storeApi";
import PaymentLogos from "../PaymentLogos/PaymentLogos";
import "./Footer.css";

export default function Footer() {
  const { t, localize } = useLocale();
  const { matches } = useCategorySearch("");
  const [collections, setCollections] = useState<StoreCollection[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    fetchCollectionLinks(controller.signal)
      .then(setCollections)
      .catch(() => {
        // Keep the main navigation available if collections are offline.
      });
    return () => controller.abort();
  }, []);

  const groups = [
    {
      title: t("footer.shop"),
      links: [
        { href: "/", label: t("common.home") },
        { href: "/store/search", label: t("search.button") },
        ...collections.filter(item => item.key && item.name).map(item => ({
          href: "/store/collection/" + encodeURIComponent(item.key),
          label: localize(item.name, item),
        })),
      ],
    },
    {
      title: t("category.categories"),
      links: [{ href: "/store/category", label: t("category.allProducts") }, ...matches],
    },
    {
      title: t("footer.shopping"),
      links: [
        { href: "/store/wishlist", label: t("nav.wishlist") },
        { href: "/store/cart", label: t("cart.title") },
        { href: "/store/checkout", label: t("checkout.title") },
        { href: "/store/orders", label: t("orders.title") },
      ],
    },
    {
      title: t("footer.help"),
      links: [
        { href: "/store/contact", label: t("help.contact") },
        { href: "/store/shipping-information", label: t("help.shipping") },
        { href: "/store/returns-cancellations", label: t("help.returns") },
      ],
    },
  ];

  return (
    <footer className="store-footer">
      <div className="store-footer-content">
        <div className="store-footer-grid">
          <div className="store-footer-identity">
            <Link href="/" aria-label={t("common.home")}>
              <BrandLogo tone="light" size="sm" />
            </Link>
            <div className="store-footer-social">
              <a href="https://instagram.com" aria-label="Instagram">
                <Image src="/store/icons/instagram.svg" alt="" width={18} height={18} />
              </a>
              <a href="https://facebook.com" aria-label="Facebook">
                <Image src="/store/icons/facebook.svg" alt="" width={18} height={18} />
              </a>
            </div>
          </div>
          {groups.map(({ title, links }) => (
            <nav key={title} aria-label={title}>
              <h2>{title}</h2>
              {links.map(({ href, label }) => (
                <Link key={href} href={href} prefetch={false}>
                  <bdi>{label}</bdi>
                </Link>
              ))}
            </nav>
          ))}
        </div>
        <div className="store-footer-base">
          <PaymentLogos size="sm" tone="dark" poweredByLabel={t("payments.poweredBy")} />
          <small>© {new Date().getFullYear()} {t("footer.copyright")}</small>
        </div>
      </div>
    </footer>
  );
}
