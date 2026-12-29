"use client";

import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { FiCheck, FiHeart, FiX } from "react-icons/fi";
import type { AppDispatch, RootState } from "@/app/redux/store";
import { dismissToast, openCartDrawer } from "@/app/redux/slices/storeCartSlice";
import { useLocale } from "@/app/store/locale/LocaleContext";
import "./StoreToast.css";

const TOAST_MS = 3200;

const StoreToast = () => {
  const dispatch = useDispatch<AppDispatch>();
  const toast = useSelector((state: RootState) => state.storeCart.toast);
  const drawerOpen = useSelector((state: RootState) => state.storeCart.drawerOpen);
  const { t, localize } = useLocale();

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => dispatch(dismissToast(toast.id)), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast, dispatch]);

  // The drawer already shows what was added, so the toast would just be noise.
  if (!toast || drawerOpen) return null;

  const message =
    toast.kind === "cart"
      ? t("product.added")
      : toast.kind === "wishlist-add"
        ? t("product.wishlistAdded")
        : t("product.wishlistRemoved");

  return (
    <div className="store-toast-region" role="status" aria-live="polite">
      <div key={toast.id} className={`store-toast is-${toast.kind}`}>
        {toast.image && (
          <span className="store-toast-image">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={toast.image} alt="" />
          </span>
        )}
        <div className="store-toast-body">
          <p className="store-toast-message">
            <span className="store-toast-icon">
              {toast.kind === "cart" ? <FiCheck size={12} /> : <FiHeart size={12} />}
            </span>
            {message}
          </p>
          <p className="store-toast-title">{localize(toast.title, { nameAr: toast.titleAr })}</p>
        </div>
        {toast.kind === "cart" && (
          <button
            type="button"
            className="store-toast-action"
            onClick={() => {
              dispatch(dismissToast(toast.id));
              dispatch(openCartDrawer());
            }}
          >
            {t("drawer.viewBag")}
          </button>
        )}
        <button
          type="button"
          className="store-toast-close"
          aria-label={t("checkout.close")}
          onClick={() => dispatch(dismissToast(toast.id))}
        >
          <FiX size={16} />
        </button>
        <span className="store-toast-timer" style={{ animationDuration: `${TOAST_MS}ms` }} />
      </div>
    </div>
  );
};

export default StoreToast;
