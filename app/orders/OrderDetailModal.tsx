"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Modal } from "react-bootstrap";
import { FiAlertTriangle, FiCheckCircle } from "react-icons/fi";
import CommonButton from "@/components/commonButton/CommonButton";
import { errorMessage } from "../website/landing-page/cmsApi";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  getAdminOrder,
  markAdminOrderPaid,
  updateAdminOrderStatus,
  type AdminOrder,
  type AdminOrderStatus,
} from "./ordersApi";

type Config = { headers: { Authorization: string } };

const money = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-AE", { style: "currency", currency }).format(amount || 0);

const dateTime = (value: string | null) => (value ? new Date(value).toLocaleString() : "—");

const STOCK_LABELS: Record<AdminOrder["stockStatus"], string> = {
  NONE: "Not reserved",
  RESERVING: "Reserving…",
  RESERVED: "Reserved",
  SHORTFALL: "Short of stock",
  ISSUED: "Shipped from stock",
  RELEASED: "Released",
};

export function OrderStatusPill({ status }: { status: AdminOrderStatus }) {
  return <span className={`admin-order-pill is-${status.toLowerCase()}`}>{ORDER_STATUS_LABELS[status]}</span>;
}

export default function OrderDetailModal({
  orderNumber,
  authConfig,
  onClose,
  onUpdated,
}: {
  orderNumber: string | null;
  authConfig: Config;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [nextStatus, setNextStatus] = useState<AdminOrderStatus | "">("");
  const [note, setNote] = useState("");
  const [carrier, setCarrier] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");

  useEffect(() => {
    if (!orderNumber) return undefined;
    let cancelled = false;
    getAdminOrder(authConfig, orderNumber).then(
      (loaded) => {
        if (cancelled) return;
        setOrder(loaded);
        setNextStatus(loaded.nextStatuses.find((status) => status !== "CANCELLED") ?? "");
        setCarrier(loaded.fulfillment.carrier);
        setTrackingNumber(loaded.fulfillment.trackingNumber);
        setError("");
        setNotice("");
      },
      (loadError: unknown) => {
        if (!cancelled) setError(errorMessage(loadError, "Failed to load the order."));
      },
    );
    return () => {
      cancelled = true;
      setOrder(null);
    };
  }, [orderNumber, authConfig]);

  const applyUpdate = (updated: AdminOrder, message: string) => {
    setOrder(updated);
    setNextStatus(updated.nextStatuses.find((status) => status !== "CANCELLED") ?? "");
    setNote("");
    setNotice(message);
    setError("");
    onUpdated();
  };

  const submitStatus = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!order || !nextStatus || busy) return;
    if (nextStatus === "CANCELLED" && !window.confirm(`Cancel order ${order.orderNumber}? Paid card orders are refunded.`)) return;
    setBusy(true);
    try {
      const updated = await updateAdminOrderStatus(authConfig, order.orderNumber, {
        status: nextStatus,
        note: note.trim() || undefined,
        carrier: carrier.trim(),
        trackingNumber: trackingNumber.trim(),
      });
      applyUpdate(updated, `Order moved to ${ORDER_STATUS_LABELS[updated.orderStatus]}.`);
    } catch (updateError) {
      setError(errorMessage(updateError, "Failed to update the order."));
    } finally {
      setBusy(false);
    }
  };

  const markPaid = async () => {
    if (!order || busy) return;
    setBusy(true);
    try {
      applyUpdate(await markAdminOrderPaid(authConfig, order.orderNumber), "Payment recorded.");
    } catch (payError) {
      setError(errorMessage(payError, "Failed to record the payment."));
    } finally {
      setBusy(false);
    }
  };

  const canMarkPaid =
    order && order.paymentMethod !== "STRIPE" && order.paymentStatus !== "PAID" && order.orderStatus !== "CANCELLED";
  const shipping = nextStatus === "SHIPPED" || nextStatus === "OUT_FOR_DELIVERY";

  return (
    <Modal show={Boolean(orderNumber)} onHide={onClose} size="xl" centered scrollable>
      <Modal.Header closeButton>
        <Modal.Title>
          Order #{orderNumber} {order && <OrderStatusPill status={order.orderStatus} />}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {error && (
          <div className="app-alert is-error mb-3" role="alert">
            {error}
          </div>
        )}
        {notice && (
          <div className="app-alert is-success mb-3" role="status">
            <FiCheckCircle /> {notice}
          </div>
        )}
        {!order ? (
          !error && <p className="app-muted">Loading…</p>
        ) : (
          <div className="admin-order-detail">
            <div className="admin-order-columns">
              <section>
                <h6>Items</h6>
                <table className="table table-sm align-middle">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th className="text-end">Qty</th>
                      <th className="text-end">Total</th>
                      <th>Stock from</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.items.map((item, index) => (
                      <tr key={`${item.variantId ?? item.productId}-${index}`}>
                        <td>
                          <div className="admin-order-item">
                            {item.image && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={item.image} alt="" />
                            )}
                            <span>
                              <strong>{item.name}</strong>
                              {item.variantLabel && <small className="app-muted d-block">{item.variantLabel}</small>}
                              <small className="app-muted d-block">{money(item.unitPrice, order.currency)} each</small>
                            </span>
                          </div>
                        </td>
                        <td className="text-end">{item.quantity}</td>
                        <td className="text-end">{money(item.lineTotal, order.currency)}</td>
                        <td className="app-muted">
                          {item.allocations.length
                            ? item.allocations
                                .map((allocation) => `${allocation.warehouse.name ?? "Warehouse"} × ${allocation.quantity}`)
                                .join(", ")
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <dl className="admin-order-totals">
                  <div><dt>Subtotal</dt><dd>{money(order.subtotal, order.currency)}</dd></div>
                  {order.discount > 0 && (
                    <div><dt>Discount {order.promoCode ? `(${order.promoCode})` : ""}</dt><dd>-{money(order.discount, order.currency)}</dd></div>
                  )}
                  <div><dt>Shipping</dt><dd>{money(order.shipping, order.currency)}</dd></div>
                  <div><dt>VAT</dt><dd>{money(order.tax, order.currency)}</dd></div>
                  {order.paymentFee > 0 && <div><dt>Payment fee</dt><dd>{money(order.paymentFee, order.currency)}</dd></div>}
                  <div className="is-total"><dt>Grand total</dt><dd>{money(order.grandTotal, order.currency)}</dd></div>
                </dl>

                <h6 className="mt-4">History</h6>
                <ol className="admin-order-history">
                  {[...order.statusHistory].reverse().map((entry, index) => (
                    <li key={`${entry.status}-${entry.at}-${index}`}>
                      <OrderStatusPill status={entry.status} />
                      <span className="app-muted">{dateTime(entry.at)} · {entry.actor}</span>
                      {entry.note && <span>{entry.note}</span>}
                    </li>
                  ))}
                </ol>
              </section>

              <aside>
                <h6>Customer</h6>
                <p className="admin-order-block">
                  <strong>{order.shippingAddress.fullName}</strong>
                  <span>{order.email}</span>
                  <span>{order.shippingAddress.phone}</span>
                  <span className="app-muted">{order.customer ? "Registered customer" : "Guest checkout"}</span>
                </p>

                <h6>Ship to</h6>
                <p className="admin-order-block">
                  <span>{order.shippingAddress.street}</span>
                  <span>{[order.shippingAddress.area, order.shippingAddress.city].filter(Boolean).join(", ")}</span>
                  {order.shippingAddress.notes && <span className="app-muted">Note: {order.shippingAddress.notes}</span>}
                </p>

                <h6>Payment</h6>
                <p className="admin-order-block">
                  <span>{PAYMENT_METHOD_LABELS[order.paymentMethod]}</span>
                  <span>
                    Status: <strong>{order.paymentStatus}</strong>
                    {order.payment.paidAt && <span className="app-muted"> · {dateTime(order.payment.paidAt)}</span>}
                  </span>
                  {order.payment.paymentIntentId && <span className="app-muted">{order.payment.paymentIntentId}</span>}
                  {order.payment.lastError && <span className="text-danger">{order.payment.lastError}</span>}
                </p>
                {canMarkPaid && (
                  <CommonButton type="button" className="Common_add_button mb-3" onClick={markPaid} disabled={busy}>
                    Mark as paid
                  </CommonButton>
                )}

                <h6>Stock</h6>
                <p className={`admin-order-block${order.stockStatus === "SHORTFALL" ? " text-danger" : ""}`}>
                  {order.stockStatus === "SHORTFALL" && <FiAlertTriangle />} {STOCK_LABELS[order.stockStatus]}
                </p>

                {order.nextStatuses.length > 0 && (
                  <form className="admin-order-update" onSubmit={submitStatus}>
                    <h6>Update status</h6>
                    <select
                      className="form-select form-select-sm"
                      value={nextStatus}
                      onChange={(event) => setNextStatus(event.target.value as AdminOrderStatus)}
                    >
                      {order.nextStatuses.map((status) => (
                        <option key={status} value={status}>
                          {ORDER_STATUS_LABELS[status]}
                        </option>
                      ))}
                    </select>
                    {shipping && (
                      <>
                        <input
                          className="form-control form-control-sm"
                          placeholder="Carrier (e.g. Aramex)"
                          value={carrier}
                          onChange={(event) => setCarrier(event.target.value)}
                        />
                        <input
                          className="form-control form-control-sm"
                          placeholder="Tracking number"
                          value={trackingNumber}
                          onChange={(event) => setTrackingNumber(event.target.value)}
                        />
                      </>
                    )}
                    <textarea
                      className="form-control form-control-sm"
                      rows={2}
                      placeholder="Note shown to the customer (optional)"
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                    />
                    <CommonButton type="submit" className="Common_add_button" disabled={busy || !nextStatus}>
                      {busy ? "Saving…" : "Save status"}
                    </CommonButton>
                  </form>
                )}
              </aside>
            </div>
          </div>
        )}
      </Modal.Body>
    </Modal>
  );
}
