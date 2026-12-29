"use client";

import Link from "next/link";
import { useDispatch } from "react-redux";
import { FiCheck, FiCreditCard, FiMapPin, FiPackage, FiRefreshCw, FiTruck, FiX } from "react-icons/fi";
import type { AppDispatch } from "@/app/redux/store";
import { addToCart } from "@/app/redux/slices/storeCartSlice";
import type { OrderDetail, OrderStatus } from "../lib/storeApi";
import { useLocale, type TranslationKey } from "../locale/LocaleContext";

const TRACK_STEPS: OrderStatus[] = ["CONFIRMED", "PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"];
const FALLBACK_IMAGE = "/store/images/product-midnight.png";

export const statusLabel = (status: OrderStatus) => `orders.status.${status}` as TranslationKey;

const productLink = (slug: string, productId: string | null) => {
  const key = (slug || productId || "").trim();
  if (!key) return "";
  const id = (productId || "").trim();
  return id && id !== key
    ? `/store/product?slug=${encodeURIComponent(key)}&id=${encodeURIComponent(id)}`
    : `/store/product?slug=${encodeURIComponent(key)}`;
};

export function useOrderFormatting() {
  const { language } = useLocale();
  const locale = language === "ar" ? "ar-AE-u-nu-latn" : "en-GB";
  return {
    formatDate: (value: string | null | undefined, withTime = false) =>
      value
        ? new Intl.DateTimeFormat(locale, withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "long" }).format(
            new Date(value),
          )
        : "",
    formatMoney: (amount: number, currency: string) =>
      new Intl.NumberFormat(language === "ar" ? "ar-AE-u-nu-latn" : "en-AE", { style: "currency", currency }).format(amount),
  };
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const { t } = useLocale();
  return <span className={`store-order-status is-${status.toLowerCase()}`}>{t(statusLabel(status))}</span>;
}

function OrderTimeline({ order }: { order: OrderDetail }) {
  const { t } = useLocale();
  const { formatDate } = useOrderFormatting();

  if (order.orderStatus === "CANCELLED") {
    return (
      <div className="order-view-cancelled">
        <FiX aria-hidden="true" />
        <div>
          <strong>{t("orders.cancelled")}</strong>
          {order.cancelledAt && <small>{formatDate(order.cancelledAt, true)}</small>}
          {order.cancelReason && <small>{order.cancelReason}</small>}
        </div>
      </div>
    );
  }

  const reachedAt = (status: OrderStatus) =>
    [...order.statusHistory].reverse().find((entry) => entry.status === status)?.at ?? null;
  const currentIndex = TRACK_STEPS.indexOf(order.orderStatus);

  return (
    <ol className="order-view-steps">
      {order.orderStatus === "PENDING_PAYMENT" && (
        <li className="is-current" aria-current="step">
          <span className="order-view-step-dot" />
          <strong>{t("orders.status.PENDING_PAYMENT")}</strong>
          <small>{formatDate(order.createdAt, true)}</small>
        </li>
      )}
      {TRACK_STEPS.map((step, index) => {
        const done = currentIndex >= index;
        const at = reachedAt(step) ?? (step === "CONFIRMED" && done ? order.createdAt : null);
        return (
          <li key={step} aria-current={currentIndex === index ? "step" : undefined} className={`${done ? "is-done" : ""}${currentIndex === index ? " is-current" : ""}`}>
            <span className="order-view-step-dot">{done && <FiCheck size={16} aria-hidden="true" />}</span>
            <strong>{t(statusLabel(step))}</strong>
            {at && <small>{formatDate(at, true)}</small>}
          </li>
        );
      })}
    </ol>
  );
}

export default function OrderDetailView({
  order,
  onCancel,
  cancelling,
}: {
  order: OrderDetail;
  onCancel?: () => void;
  cancelling?: boolean;
}) {
  const { t } = useLocale();
  const dispatch = useDispatch<AppDispatch>();
  const { formatDate, formatMoney } = useOrderFormatting();
  const money = (amount: number) => formatMoney(amount, order.currency);

  const buyAgain = (item: OrderDetail["items"][number]) => {
    if (!item.productId) return;
    dispatch(
      addToCart({
        id: item.productId,
        variantId: item.variantId ?? undefined,
        slug: item.slug || undefined,
        name: item.name,
        image: item.image || FALLBACK_IMAGE,
        price: item.unitPrice,
        variant: item.variantLabel || undefined,
      }),
    );
  };

  return (
    <div className="order-view-detail">
      <div className="order-view-detail-head">
        <div>
          <h1>{t("orders.details")}</h1>
          <p>
            <bdi>#{order.orderNumber}</bdi>
            <span>{t("orders.placed")} · {formatDate(order.createdAt)}</span>
          </p>
        </div>
        <OrderStatusBadge status={order.orderStatus} />
      </div>

      <div className="order-progress">
        <OrderTimeline order={order} />
        {order.fulfillment.trackingNumber && order.orderStatus !== "CANCELLED" && (
          <p className="order-view-tracking">
            <FiTruck aria-hidden="true" />
            <span>{t("orders.tracking", { carrier: order.fulfillment.carrier, number: order.fulfillment.trackingNumber })}</span>
          </p>
        )}
      </div>

      <div className="order-view-detail-grid">
        <div className="order-panel">
          <h2><FiPackage aria-hidden="true" />{t("summary.orderSummary")}</h2>
          <ul className="order-view-lines">
            {order.items.map((item, index) => {
              const href = productLink(item.slug, item.productId);
              return (
                <li key={`${item.productId}-${index}`}>
                  <span className="order-view-line-img">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {item.image ? <img src={item.image} alt="" /> : <FiPackage aria-hidden="true" />}
                  </span>
                  <div className="order-view-line-info">
                    {href ? <Link href={href}>{item.name}</Link> : <span>{item.name}</span>}
                    {item.variantLabel && <small>{item.variantLabel}</small>}
                    <small>
                      {item.quantity} × {money(item.unitPrice)}
                    </small>
                    <div className="order-view-line-actions">
                      {item.productId && order.orderStatus !== "PENDING_PAYMENT" && (
                        <button type="button" onClick={() => buyAgain(item)}>
                          <FiRefreshCw aria-hidden="true" /> {t("orders.buyAgain")}
                        </button>
                      )}
                    </div>
                  </div>
                  <strong>{money(item.lineTotal)}</strong>
                </li>
              );
            })}
          </ul>
        </div>

        <aside className="order-view-side">
          <div className="order-panel">
            <h2><FiMapPin aria-hidden="true" />{t("orders.shippingAddress")}</h2>
            <p className="order-view-address">
              <strong>{order.shippingAddress.fullName}</strong>
              <span>{order.shippingAddress.street}</span>
              <span>{[order.shippingAddress.area, order.shippingAddress.city].filter(Boolean).join(", ")}</span>
              <span>{order.shippingAddress.phone}</span>
              <span>{order.email}</span>
            </p>
          </div>

          <div className="order-panel">
            <h2><FiCreditCard aria-hidden="true" />{t("orders.payment")}</h2>
            <p className="order-method">
              <span>{t(`orders.method.${order.paymentMethod}` as TranslationKey)}</span>
              <strong data-payment={order.paymentStatus}>{t(`orders.payment.${order.paymentStatus}` as TranslationKey)}</strong>
            </p>
            <dl className="order-view-totals">
              <div>
                <dt>{t("orders.subtotal")}</dt>
                <dd>{money(order.subtotal)}</dd>
              </div>
              {order.discount > 0 && (
                <div>
                  <dt>
                    {t("orders.discount")}
                    {order.promoCode ? ` (${order.promoCode})` : ""}
                  </dt>
                  <dd>-{money(order.discount)}</dd>
                </div>
              )}
              <div>
                <dt>{t("orders.delivery")}</dt>
                <dd>{order.shipping > 0 ? money(order.shipping) : t("summary.free")}</dd>
              </div>
              <div>
                <dt>{t("orders.vat")}</dt>
                <dd>{money(order.tax)}</dd>
              </div>
              {order.paymentFee > 0 && (
                <div>
                  <dt>{t("orders.fee")}</dt>
                  <dd>{money(order.paymentFee)}</dd>
                </div>
              )}
              <div className="is-total">
                <dt>{t("orders.orderTotal")}</dt>
                <dd>{money(order.grandTotal)}</dd>
              </div>
            </dl>
          </div>

          {onCancel && order.canCancel && (
            <button type="button" className="order-view-cancel" onClick={onCancel} disabled={cancelling}>
              {cancelling ? t("common.loading") : t("orders.cancel")}
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
