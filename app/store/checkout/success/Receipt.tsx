import Link from "next/link";
import { FiAlertCircle, FiCheck, FiClock, FiCreditCard, FiMapPin, FiPackage } from "react-icons/fi";
import { useLocale, type TranslationKey } from "../../locale/LocaleContext";
import type { PersistedStorePaymentMethod, StoreOrder } from "../stripeCheckoutApi";

const methods: Record<PersistedStorePaymentMethod, TranslationKey> = {
  STRIPE: "checkout.methodCard",
  TABBY: "checkout.methodTabby",
  TAMARA: "checkout.methodTamara",
  PAYPAL: "checkout.methodPaypal",
  COD: "checkout.methodCod",
};

export default function Receipt({ order, fromCart }: { order: StoreOrder; fromCart: boolean }) {
  const { t, language } = useLocale();
  const money = new Intl.NumberFormat(language === "ar" ? "ar-AE" : "en-AE", {
    style: "currency", currency: order.currency,
  }).format;
  const { paymentStatus, paymentMethod, shippingAddress: address } = order;
  const provider = t(methods[paymentMethod]);
  const total = money(order.grandTotal);
  const cancelled = order.orderStatus === "CANCELLED" || paymentStatus === "REFUNDED";
  const failed = !cancelled && (paymentStatus === "FAILED" || paymentStatus === "CANCELLED");
  const pending = !cancelled && (paymentStatus === "PROCESSING" ||
    (paymentMethod === "STRIPE" && paymentStatus === "PENDING"));
  const state = cancelled || failed ? "error" : pending ? "pending" : "confirmed";

  function message() {
    if (cancelled) return [t("orders.cancelled"), t(`orders.payment.${paymentStatus}`)];
    if (failed) return [t("checkout.paymentNotCompleted"), order.paymentError || t("checkout.paymentFailed")];
    if (pending) return [t("checkout.verifyingPayment"), t("checkout.paymentProcessingNote")];
    if (paymentStatus === "PAID") return [t("checkout.orderPlaced"), t("checkout.orderPlacedNote")];
    if (paymentMethod === "COD") return [t("checkout.orderPlaced"), t("checkout.codConfirmedNote", { amount: total })];
    return [t("checkout.orderReceived"), t("checkout.awaitingProviderNote", { provider })];
  }

  const [title, note] = message();
  const rows = [
    [t("summary.subtotal"), money(order.subtotal)],
    ...(order.discount > 0 ? [[t("checkout.discount"), money(-order.discount)]] : []),
    [t("summary.shipping"), order.shipping === 0 ? t("summary.free") : money(order.shipping)],
    ...(order.tax > 0 ? [[t("checkout.tax"), money(order.tax)]] : []),
    ...(order.paymentFee > 0 ? [[t("checkout.codFee"), money(order.paymentFee)]] : []),
  ];

  return (
    <section className="store-receipt">
      <header className="receipt-status" data-state={state}>
        <span className="receipt-icon" aria-hidden="true">
          {state === "confirmed" ? <FiCheck /> : pending ? <FiClock /> : <FiAlertCircle />}
        </span>
        <div role="status">
          <h1>{title}</h1>
          <p>{note}</p>
        </div>
        <bdi className="receipt-number">{t("checkout.orderNumber", { number: order.orderNumber })}</bdi>
      </header>

      {!failed && !cancelled && (
        <div className="receipt-layout">
          <section className="receipt-panel">
            <h2>{t("summary.orderSummary")}</h2>
            <ul className="receipt-products">
              {order.items.map((item, index) => (
                <li key={index}>
                  <span className="receipt-photo">
                    {item.image ? (
                      /* eslint-disable-next-line @next/next/no-img-element -- remote product photo */
                      <img src={item.image} alt="" />
                    ) : <FiPackage aria-hidden="true" />}
                  </span>
                  <div>
                    <strong dir="auto">{item.name}</strong>
                    {item.variantLabel && <p dir="auto">{item.variantLabel}</p>}
                    <p>{item.quantity} × <bdi>{money(item.unitPrice)}</bdi></p>
                  </div>
                  <bdi>{money(item.lineTotal)}</bdi>
                </li>
              ))}
            </ul>
            <dl className="receipt-totals">
              {rows.map(([label, value]) => (
                <div key={label}><dt>{label}</dt><dd><bdi>{value}</bdi></dd></div>
              ))}
              <div className="receipt-total"><dt>{t("summary.total")}</dt><dd><bdi>{total}</bdi></dd></div>
            </dl>
          </section>
          <aside className="receipt-panel receipt-details">
            <h2><FiMapPin aria-hidden="true" />{t("checkout.shipTo")}</h2>
            <address>
              <strong dir="auto">{address.fullName}</strong>
              <p dir="auto">{[address.street, address.area, address.city].filter(Boolean).join(", ")}</p>
            </address>
            <h2><FiCreditCard aria-hidden="true" />{t("checkout.paymentMethodLabel")}</h2>
            <div className="receipt-method">
              {provider}
              <span data-paid={paymentStatus === "PAID"}>{t(`orders.payment.${paymentStatus}`)}</span>
            </div>
          </aside>
        </div>
      )}

      <div className="receipt-actions">
        {failed ? (
          <Link href={fromCart ? "/store/checkout" : "/store/cart"}>{t("checkout.backToCheckout")}</Link>
        ) : (
          <Link href={`/store/orders/${encodeURIComponent(order.orderNumber)}?email=${encodeURIComponent(order.email)}`}>
            {t("orders.viewDetails")}
          </Link>
        )}
        <Link href="/store/category">{t("cart.continueShopping")}</Link>
      </div>
    </section>
  );
}
