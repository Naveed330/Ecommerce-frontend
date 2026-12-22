"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { FiAlertCircle, FiChevronRight, FiPackage } from "react-icons/fi";
import { apiErrorMessage, cancelMyOrder, fetchMyOrder, trackOrder, type OrderDetail } from "../../lib/storeApi";
import { useCustomerSession } from "../../lib/useCustomerSession";
import { useLocale } from "../../locale/LocaleContext";
import OrderDetailView from "../OrderDetailView";
import "../Orders.css";
import "../OrderDetails.css";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function OrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: SearchParams;
}) {
  const { orderNumber: rawNumber } = use(params);
  const query = use(searchParams);
  const orderNumber = decodeURIComponent(rawNumber);
  const email = typeof query.email === "string" ? query.email : "";
  const { t } = useLocale();
  const { token, handleAuthError } = useCustomerSession();

  const [result, setResult] = useState<{ key: string; order: OrderDetail | null; error: string | null } | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const key = `${orderNumber}:${token ?? ""}:${email}`;

  useEffect(() => {
    let cancelled = false;
    // Signed-in shoppers read their own order; guests unlock it with the checkout email.
    const request = token ? fetchMyOrder(token, orderNumber) : email ? trackOrder(orderNumber, email) : null;
    if (!request) return undefined;
    request.then(
      (order) => {
        if (!cancelled) setResult({ key, order, error: null });
      },
      async (error: unknown) => {
        if (cancelled || (token && handleAuthError(error))) return;
        // A signed-in shopper may be opening a guest order from an email link.
        if (token && email) {
          try {
            const order = await trackOrder(orderNumber, email);
            if (!cancelled) setResult({ key, order, error: null });
            return;
          } catch {
            // fall through to the original error
          }
        }
        if (!cancelled) setResult({ key, order: null, error: apiErrorMessage(error) });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [token, orderNumber, email, key, handleAuthError]);

  const canLookUp = Boolean(token || email);
  const loading = canLookUp && (!result || result.key !== key);
  const order = loading || !canLookUp ? null : result?.order ?? null;
  // Cancelling needs an authenticated owner; guests contact support instead.
  const canCancelHere = Boolean(token && order?.canCancel);

  const cancel = async () => {
    if (!token || !order || !window.confirm(t("orders.cancelConfirm"))) return;
    setCancelling(true);
    setActionError(null);
    try {
      const updated = await cancelMyOrder(token, order.orderNumber, "Cancelled by customer");
      setResult({ key, order: updated, error: null });
    } catch (error) {
      if (!handleAuthError(error)) setActionError(apiErrorMessage(error));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <section className="orders-page order-details-page">
      <nav className="orders-trail" aria-label={t("orders.details")}>
        <Link href="/">{t("common.home")}</Link><FiChevronRight aria-hidden="true" />
        <Link href="/store/orders">{t("orders.title")}</Link><FiChevronRight aria-hidden="true" />
        <span aria-current="page">{t("orders.details")}</span>
      </nav>

      {loading ? (
        <div className="orders-state" role="status"><FiPackage aria-hidden="true" />{t("common.loading")}</div>
      ) : order ? (
        <>
          {actionError && (
            <p className="orders-error" role="alert">
              {actionError}
            </p>
          )}
          <OrderDetailView order={order} onCancel={canCancelHere ? cancel : undefined} cancelling={cancelling} />
        </>
      ) : (
        <div className="orders-state">
          <FiAlertCircle size={36} aria-hidden="true" />
          <h1>{t(canLookUp ? "checkout.orderNotFound" : "orders.trackTitle")}</h1>
          <p role="status">{(canLookUp && result?.error) || t("orders.trackCopy")}</p>
          <Link href="/store/orders" className="orders-button">
            {t(token ? "orders.title" : "orders.track")}
          </Link>
        </div>
      )}
    </section>
  );
}
