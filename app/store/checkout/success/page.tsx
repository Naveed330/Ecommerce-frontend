"use client";

import { use, useEffect, useRef, useState } from "react";
import Receipt from "./Receipt";
import Link from "next/link";
import { useDispatch } from "react-redux";
import { FiAlertCircle, FiLoader } from "react-icons/fi";
import "./Receipt.css";
import { useLocale } from "../../locale/LocaleContext";
import type { AppDispatch } from "@/app/redux/store";
import { clearCart, removeFromCart } from "@/app/redux/slices/storeCartSlice";
import {
  fetchStoreOrder,
  readOrderAccess,
  takeOrderedLines,
  type CheckoutApiError,
  type StoreOrder,
} from "../stripeCheckoutApi";


type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const MAX_POLLS = 8;
const POLL_INTERVAL_MS = 2000;

export default function CheckoutSuccessPage({ searchParams }: { searchParams: SearchParams }) {
  const params = use(searchParams);
  const orderNumber = typeof params.order === "string" ? params.order : "";
  const [access, setAccess] = useState<{ order: string; token: string } | null>(null);
  const token = access?.order === orderNumber ? access.token : "";
  useEffect(() => {
    setAccess({ order: orderNumber, token: readOrderAccess(orderNumber) });
    // Stripe may append payment details on a 3-D Secure return. Remove them from the address bar.
    const clean = new URLSearchParams({ order: orderNumber, ...(params.cart === "1" ? { cart: "1" } : {}) });
    window.history.replaceState(window.history.state, "", `/store/checkout/success?${clean}`);
  }, [orderNumber, params.cart]);
  const fromCart = params.cart === "1";

  const dispatch = useDispatch<AppDispatch>();
  const { t } = useLocale();
  const [attempt, setAttempt] = useState(0);
  const [order, setOrder] = useState<StoreOrder | null>(null);
  const [error, setError] = useState<CheckoutApiError | null>(null);
  const bagUpdated = useRef(false);

  // Webhooks can lag behind the redirect, so poll briefly while the payment is still pending.
  useEffect(() => {
    if (!orderNumber || !token) return undefined;
    let cancelled = false;
    let timer: number | undefined;

    fetchStoreOrder(orderNumber, token).then(
      (result) => {
        if (cancelled) return;
        setOrder(result);
        const isOffline = result.paymentMethod !== "STRIPE";
        const accepted =
          result.paymentStatus === "PAID" ||
          result.paymentStatus === "PROCESSING" ||
          (isOffline && result.paymentStatus === "PENDING");
        if (fromCart && accepted && !bagUpdated.current) {
          bagUpdated.current = true;
          // Only the ordered lines leave the bag; items the payment method couldn't cover stay behind.
          const orderedLines = takeOrderedLines(result.orderNumber);
          if (orderedLines) orderedLines.forEach((key) => dispatch(removeFromCart(key)));
          else dispatch(clearCart());
        }
        if (
          !isOffline &&
          (result.paymentStatus === "PENDING" || result.paymentStatus === "PROCESSING") &&
          attempt < MAX_POLLS
        ) {
          timer = window.setTimeout(() => setAttempt((current) => current + 1), POLL_INTERVAL_MS);
        }
      },
      (fetchError: CheckoutApiError) => {
        if (!cancelled) setError(fetchError);
      },
    );

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [orderNumber, token, attempt, fromCart, dispatch]);

  const unavailable = !orderNumber || (access?.order === orderNumber && !token) || (error && !order);
  if (unavailable || !order) {
    return (
      <section className="store-receipt">
        <div className="receipt-status" role="status" data-state={unavailable ? "error" : "pending"}>
          <span className="receipt-icon" aria-hidden="true">
            {unavailable ? <FiAlertCircle /> : <FiLoader className="receipt-loader" />}
          </span>
          <h1>{t(unavailable ? "checkout.orderNotFound" : "checkout.verifyingPayment")}</h1>
          {unavailable && (
            <div className="receipt-actions">
              {error && (
                <button type="button" onClick={() => {
                  setError(null);
                  setAttempt((current) => current + 1);
                }}>{t("common.retry")}</button>
              )}
              <Link href="/store/orders">{t("orders.trackTitle")}</Link>
              <Link href="/store/category">{t("cart.continueShopping")}</Link>
            </div>
          )}
        </div>
      </section>
    );
  }

  return <Receipt order={order} fromCart={fromCart} />;
}
