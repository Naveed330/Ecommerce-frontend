"use client";

import Link from "next/link";
import { useSelector } from "react-redux";
import { FiArrowRight, FiChevronRight, FiHeart } from "react-icons/fi";
import type { RootState } from "@/app/redux/store";
import ProductCard from "../components/ProductSection/ProductCard";
import { useStoreProducts } from "../lib/useStoreProducts";
import { useLocale } from "../locale/LocaleContext";
import "../components/ShoppingPage.css";

export default function WishlistPage() {
    const { t } = useLocale();
    const wishlist = useSelector((state: RootState) => state.storeCart.wishlist);
    const { products, loading } = useStoreProducts({ sort: "newest", limit: 12 });
    const saved = new Set(wishlist.map((item) => item.id));
    const live = new Map(products.map((product) => [product.id, product]));
    const missing = [...saved].filter((id) => !live.has(id));
    const { products: olderProducts } = useStoreProducts(
        !loading && missing.length ? { ids: missing, limit: 100 } : null,
    );
    for (const product of olderProducts) live.set(product.id, product);
    const arrivals = products.filter((product) => !saved.has(product.id)).slice(0, 4);

    return (
        <section className="store-shopping-page">
            <nav className="shopping-trail" aria-label={t("wishlist.title")}>
                <Link href="/">{t("common.home")}</Link>
                <FiChevronRight aria-hidden="true" />
                <span aria-current="page">{t("nav.wishlist")}</span>
            </nav>

            <div className="shopping-heading">
                <h1>
                    {t("wishlist.title")}
                    <span aria-live="polite">{wishlist.length}</span>
                </h1>
                {wishlist.length > 0 && (
                    <Link href="/store/category">{t("cart.continueShopping")} <FiArrowRight aria-hidden="true" /></Link>
                )}
            </div>

            {wishlist.length === 0 ? (
                <div className="shopping-empty">
                    <span><FiHeart size={28} aria-hidden="true" /></span>
                    <div>
                        <h2>{t("wishlist.empty")}</h2>
                        <p>{t("wishlist.emptyNote")}</p>
                    </div>
                    <Link href="/store/category">{t("drawer.startShopping")} <FiArrowRight aria-hidden="true" /></Link>
                </div>
            ) : (
                <div className="shopping-grid">
                    {wishlist.map((item) => (
                        <ProductCard key={item.id} product={live.get(item.id) ?? item} />
                    ))}
                </div>
            )}

            {(loading || arrivals.length > 0) && (
                <section className="shopping-arrivals">
                    <div className="shopping-heading">
                        <h2>{t("section.newArrival")}</h2>
                        <Link href="/store/category">{t("home.shopAll")} <FiArrowRight aria-hidden="true" /></Link>
                    </div>
                    <div className="shopping-grid" aria-busy={loading}>
                        {loading
                            ? [0, 1, 2, 3].map((id) => <div key={id} className="shopping-placeholder" aria-hidden="true" />)
                            : arrivals.map((item) => <ProductCard key={item.id} product={item} />)}
                    </div>
                </section>
            )}
        </section>
    );
}
