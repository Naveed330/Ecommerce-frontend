"use client";

import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import {
    FiArrowLeft,
    FiArrowRight,
    FiChevronRight,
    FiLock,
    FiMinus,
    FiPlus,
    FiRefreshCw,
    FiShield,
    FiShoppingBag,
    FiTrash2,
    FiTruck,
} from "react-icons/fi";
import "./Cart.css";
import ProductCard from "../components/ProductSection/ProductCard";
import "../components/ShoppingPage.css";
import PaymentLogos from "../components/PaymentLogos/PaymentLogos";
import { useStoreProducts } from "../lib/useStoreProducts";
import { useLocale } from "../locale/LocaleContext";
import type { AppDispatch, RootState } from "@/app/redux/store";
import {
    FREE_SHIPPING_THRESHOLD,
    MAX_ITEM_QUANTITY,
    clearCart,
    removeFromCart,
    selectCartCount,
    selectCartSubtotal,
    setCartQuantity,
    shippingFor,
} from "@/app/redux/slices/storeCartSlice";

export default function CartPage() {
    const dispatch = useDispatch<AppDispatch>();
    const items = useSelector((state: RootState) => state.storeCart.items);
    const count = useSelector(selectCartCount);
    const subtotal = useSelector(selectCartSubtotal);
    const { t, formatPrice, localize } = useLocale();

    const { products, loading } = useStoreProducts({ sort: "popular", limit: 12 });
    const inBag = new Set(items.map((item) => item.id));
    const suggestions = products.filter((product) => !inBag.has(product.id)).slice(0, 4);

    const shipping = shippingFor(subtotal, items);
    const total = subtotal + shipping;
    const savings = items.reduce(
        (sum, item) =>
            sum + (item.originalPrice && item.originalPrice > item.price ? (item.originalPrice - item.price) * item.quantity : 0),
        0
    );
    const remaining = shipping === 0 ? 0 : Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
    const progress = shipping === 0 ? 1 : Math.min(1, subtotal / FREE_SHIPPING_THRESHOLD);

    return (
        <section className="store-shopping-page">
            <nav className="shopping-trail" aria-label={t("cart.title")}>
                <Link href="/">{t("common.home")}</Link>
                <FiChevronRight aria-hidden="true" />
                <span aria-current="page">{t("cart.title")}</span>
            </nav>
            <div className="shopping-heading">
                <h1>{t("cart.title")}<span aria-live="polite">{count}</span></h1>
            </div>

            {items.length === 0 ? (
                <div className="shopping-empty">
                    <span><FiShoppingBag size={28} aria-hidden="true" /></span>
                    <div>
                        <h2>{t("cart.empty")}</h2>
                        <p>{t("cart.emptyNote")}</p>
                    </div>
                    <Link href="/store/category">
                        {t("cart.continueShopping")} <FiArrowRight aria-hidden="true" />
                    </Link>
                </div>
            ) : (
                <div className="store-cart-layout">
                    <div className="store-cart-main">
                        <div className="store-cart-shipping" data-free={remaining === 0}>
                            <p>
                                <FiTruck size={18} aria-hidden="true" />
                                {remaining > 0
                                    ? t("drawer.freeShippingLeft", { amount: formatPrice(remaining) })
                                    : t("drawer.freeShippingUnlocked")}
                            </p>
                            <div className="store-cart-shipping-bar">
                                <span
                                    className={remaining === 0 ? "is-complete" : undefined}
                                    style={{ width: `${progress * 100}%` }}
                                />
                            </div>
                        </div>

                        <div className="store-cart-table-head">
                            <span>{t("cart.product")}</span>
                            <span>{t("cart.quantity")}</span>
                            <span>{t("cart.total")}</span>
                        </div>

                        <ul className="store-cart-list">
                            {items.map((item) => (
                                <li className="store-cart-row" key={item.key}>
                                    <div className="store-cart-product">
                                        <Link
                                            href={(item.slug || item.id)
                                                ? `/store/product?slug=${encodeURIComponent((item.slug || item.id).trim())}${item.id && item.slug && item.id !== item.slug ? `&id=${encodeURIComponent(item.id)}` : ""}`
                                                : "/store/category"}
                                            className="store-cart-image"
                                        >
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img src={item.image} alt={localize(item.name, item)} />
                                        </Link>
                                        <div>
                                            <p className="store-cart-name">{localize(item.name, item)}</p>
                                            {item.variant && <p className="store-cart-variant">{item.variant}</p>}
                                            <p className="store-cart-unit">
                                                {formatPrice(item.price)}
                                                {item.originalPrice !== undefined && item.originalPrice > item.price && (
                                                    <s className="store-previous-price">{formatPrice(item.originalPrice)}</s>
                                                )}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="store-qty">
                                        <button
                                            type="button"
                                            aria-label={t("cart.decrease", { name: localize(item.name, item) })}
                                            disabled={item.quantity <= 1}
                                            onClick={() =>
                                                dispatch(setCartQuantity({ key: item.key, quantity: item.quantity - 1 }))
                                            }
                                        >
                                            <FiMinus size={14} aria-hidden="true" />
                                        </button>
                                        <span key={item.quantity}>{item.quantity}</span>
                                        <button
                                            type="button"
                                            aria-label={t("cart.increase", { name: localize(item.name, item) })}
                                            disabled={item.quantity >= MAX_ITEM_QUANTITY}
                                            onClick={() =>
                                                dispatch(setCartQuantity({ key: item.key, quantity: item.quantity + 1 }))
                                            }
                                        >
                                            <FiPlus size={14} aria-hidden="true" />
                                        </button>
                                    </div>

                                    <div className="store-cart-line-total">{formatPrice(item.price * item.quantity)}</div>

                                    <button
                                        type="button"
                                        className="store-cart-remove"
                                        aria-label={`${t("drawer.remove")} ${localize(item.name, item)}`}
                                        onClick={() => dispatch(removeFromCart(item.key))}
                                    >
                                        <FiTrash2 size={18} aria-hidden="true" />
                                    </button>
                                </li>
                            ))}
                        </ul>

                        <div className="store-cart-actions">
                            <Link href="/store/category" className="store-cart-back">
                                <FiArrowLeft size={16} aria-hidden="true" />
                                {t("cart.continueShopping")}
                            </Link>
                            <button type="button" className="store-cart-clear" onClick={() => dispatch(clearCart())}>
                                {t("cart.clearCart")}
                            </button>
                        </div>
                    </div>

                    <aside className="store-cart-summary">
                        <h2 className="store-summary-title">{t("summary.orderSummary")}</h2>
                        <div className="store-summary-row">
                            <span>
                                {t("summary.subtotal")}
                            </span>
                            <span>{formatPrice(subtotal + savings)}</span>
                        </div>
                        {savings > 0 && (
                            <div className="store-summary-row is-savings">
                                <span>{t("checkout.discount")}</span>
                                <span>-{formatPrice(savings)}</span>
                            </div>
                        )}
                        <div className="store-summary-row">
                            <span>{t("summary.shipping")}</span>
                            <span className={shipping === 0 ? "is-free" : undefined}>{shipping === 0 ? t("summary.free") : formatPrice(shipping)}</span>
                        </div>
                        <div className="store-summary-row store-summary-total" aria-live="polite">
                            <span>{t("summary.total")}</span>
                            <span key={total}>{formatPrice(total)}</span>
                        </div>

                        <Link href="/store/checkout" className="store-solid-btn store-cart-checkout">
                            <FiLock size={16} aria-hidden="true" />
                            {t("cart.proceedToCheckout")}
                        </Link>

                        <PaymentLogos className="store-cart-logos" poweredByLabel={t("payments.poweredBy")} />

                        <ul className="store-cart-trust">
                            <li>
                                <FiShield size={16} aria-hidden="true" />
                                {t("feature.securePayment")}
                            </li>
                            <li>
                                <FiRefreshCw size={16} aria-hidden="true" />
                                {t("marquee.returns")}
                            </li>
                            <li>
                                <FiTruck size={16} aria-hidden="true" />
                                {t("marquee.cod")}
                            </li>
                        </ul>
                    </aside>
                </div>
            )}

            {(loading || suggestions.length > 0) && (
                <section className="shopping-arrivals">
                    <div className="shopping-heading">
                        <h2>{t("section.alsoLike")}</h2>
                        <Link href="/store/category">{t("home.shopAll")} <FiArrowRight aria-hidden="true" /></Link>
                    </div>
                    <div className="shopping-grid" aria-busy={loading}>
                        {loading
                            ? [0, 1, 2, 3].map((id) => <div key={id} className="shopping-placeholder" aria-hidden="true" />)
                            : suggestions.map((item) => <ProductCard key={item.id} product={item} />)}
                    </div>
                </section>
            )}
        </section>
    );
}
