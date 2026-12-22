"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { FiArrowRight, FiLock, FiMinus, FiPlus, FiShoppingBag, FiTrash2, FiTruck, FiX } from "react-icons/fi";
import type { AppDispatch, RootState } from "@/app/redux/store";
import {
  FREE_SHIPPING_THRESHOLD,
  shippingFor,
  closeCartDrawer,
  dismissToast,
  removeFromCart,
  selectCartCount,
  selectCartSubtotal,
  setCartQuantity,
} from "@/app/redux/slices/storeCartSlice";
import { useLocale } from "@/app/store/locale/LocaleContext";
import PaymentLogos from "../PaymentLogos/PaymentLogos";
import "./CartDrawer.css";

const CartDrawer = () => {
  const dispatch = useDispatch<AppDispatch>();
  const pathname = usePathname();
  const { t, formatPrice, localize } = useLocale();
  const open = useSelector((state: RootState) => state.storeCart.drawerOpen);
  const items = useSelector((state: RootState) => state.storeCart.items);
  const count = useSelector(selectCartCount);
  const subtotal = useSelector(selectCartSubtotal);
  const panel = useRef<HTMLDialogElement>(null);

  const shipsFree = shippingFor(subtotal, items) === 0;
  const remaining = shipsFree ? 0 : Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const shippingProgress = shipsFree ? 1 : Math.min(1, subtotal / FREE_SHIPPING_THRESHOLD);

  const close = () => dispatch(closeCartDrawer());

  // Navigating anywhere (e.g. "View Bag") dismisses the drawer.
  useEffect(() => {
    dispatch(closeCartDrawer());
  }, [pathname, dispatch]);

  useEffect(() => {
    const dialog = panel.current;
    if (!dialog || !open) return;
    dispatch(dismissToast());
    dialog.showModal();
    return () => dialog.close();
  }, [open, dispatch]);

  return (
    <dialog
      ref={panel}
      className="store-drawer-root"
      aria-labelledby="store-drawer-title"
      onCancel={close}
      onClick={event => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="store-drawer">
        <header className="store-drawer-head">
          <FiShoppingBag size={23} aria-hidden="true" />
          <h2 id="store-drawer-title">{t("drawer.title")}</h2>
          <span aria-live="polite">{count}</span>
          <button
            type="button"
            className="store-drawer-close"
            onClick={close}
            aria-label={t("drawer.close")}
          >
            <FiX size={22} aria-hidden="true" />
          </button>
        </header>

        {items.length > 0 && (
          <div className="store-drawer-shipping" data-free={shipsFree}>
            <p>
              <FiTruck size={16} aria-hidden="true" />
              {remaining > 0
                ? t("drawer.freeShippingLeft", { amount: formatPrice(remaining) })
                : t("drawer.freeShippingUnlocked")}
            </p>
            <div className="store-drawer-shipping-bar">
              <span
                className={remaining === 0 ? "is-complete" : undefined}
                style={{ transform: `scaleX(${shippingProgress})` }}
              />
            </div>
          </div>
        )}

        {items.length === 0 ? (
          <div className="store-drawer-empty">
            <span className="store-drawer-empty-icon">
              <FiShoppingBag size={34} aria-hidden="true" />
            </span>
            <h3>{t("cart.empty")}</h3>
            <p>{t("drawer.emptyNote")}</p>
            <Link href="/store/category" className="store-drawer-primary" onClick={close}>
              {t("drawer.startShopping")} <FiArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <ul className="store-drawer-items">
            {items.map((item) => (
              <li key={item.key} className="store-drawer-item">
                <span className="store-drawer-item-image">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.image} alt={localize(item.name, item)} />
                </span>
                <div className="store-drawer-item-body">
                  <div className="store-drawer-item-top">
                    <p className="store-drawer-item-name">{localize(item.name, item)}</p>
                    <button
                      type="button"
                      className="store-drawer-item-remove"
                      onClick={() => dispatch(removeFromCart(item.key))}
                      aria-label={`${t("drawer.remove")} ${localize(item.name, item)}`}
                    >
                      <FiTrash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                  {item.variant && <p className="store-drawer-item-variant">{item.variant}</p>}
                  <div className="store-drawer-item-bottom">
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
                        onClick={() =>
                          dispatch(setCartQuantity({ key: item.key, quantity: item.quantity + 1 }))
                        }
                      >
                        <FiPlus size={14} aria-hidden="true" />
                      </button>
                    </div>
                    <span className="store-drawer-item-price">
                      {formatPrice(item.price * item.quantity)}
                      {item.originalPrice !== undefined && item.originalPrice > item.price && (
                        <s className="store-previous-price">{formatPrice(item.originalPrice * item.quantity)}</s>
                      )}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        {items.length > 0 && (
          <footer className="store-drawer-foot">
            <div className="store-drawer-subtotal">
              <span>{t("summary.subtotal")}</span>
              <strong aria-live="polite">{formatPrice(subtotal)}</strong>
            </div>
            <div className="store-drawer-actions">
              <Link href="/store/cart" className="store-drawer-secondary" onClick={close}>
                {t("drawer.viewBag")}
              </Link>
              <Link href="/store/checkout" className="store-drawer-primary" onClick={close}>
                <FiLock size={15} aria-hidden="true" />
                {t("drawer.checkout")}
              </Link>
            </div>
            <div className="store-drawer-secure">
              <span>{t("drawer.secure")}</span>
              <PaymentLogos size="sm" poweredByLabel={t("payments.poweredBy")} />
            </div>
          </footer>
        )}
      </div>
    </dialog>
  );
};

export default CartDrawer;
