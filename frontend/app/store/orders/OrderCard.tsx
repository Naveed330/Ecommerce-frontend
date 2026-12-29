import Link from "next/link";
import { FiChevronRight, FiPackage } from "react-icons/fi";
import type { OrderDetail } from "../lib/storeApi";
import { useLocale } from "../locale/LocaleContext";
import { OrderStatusBadge, useOrderFormatting } from "./OrderDetailView";

type OrderSummary = Pick<OrderDetail, "orderNumber" | "orderStatus" | "createdAt" | "items" | "shippingAddress" | "grandTotal" | "currency">;

export default function OrderCard({ order }: { order: OrderSummary }) {
  const { t } = useLocale();
  const { formatMoney, formatDate } = useOrderFormatting();
  return (
    <li className="orders-card">
      <div className="orders-card-head">
        <h2>{t("checkout.orderNumber", { number: order.orderNumber })}</h2>
        <OrderStatusBadge status={order.orderStatus} />
      </div>
      <ul className="orders-products">
        {order.items.slice(0, 3).map((item, index) => (
          <li key={index}>
            <span className="orders-thumb">
              {item.image ? (
                /* eslint-disable-next-line @next/next/no-img-element -- catalog thumbnails are remote */
                <img src={item.image} alt="" />
              ) : <FiPackage aria-hidden="true" />}
            </span>
            <div>
              <strong dir="auto">{item.name}</strong>
              {item.variantLabel && <p dir="auto">{item.variantLabel}</p>}
            </div>
            <span>× {item.quantity}</span>
          </li>
        ))}
        {order.items.length > 3 && <li className="orders-more">+{order.items.length - 3}</li>}
      </ul>
      <div className="orders-card-footer">
        <dl>
          <div><dt>{t("orders.placed")}</dt><dd>{formatDate(order.createdAt)}</dd></div>
          <div><dt>{t("orders.shipTo")}</dt><dd dir="auto">{order.shippingAddress.fullName}</dd></div>
          <div><dt>{t("orders.total")}</dt><dd>{formatMoney(order.grandTotal, order.currency)}</dd></div>
        </dl>
        <Link className="orders-button" href={`/store/orders/${encodeURIComponent(order.orderNumber)}`}>
          {t("orders.viewDetails")} <FiChevronRight aria-hidden="true" />
        </Link>
      </div>
    </li>
  );
}
