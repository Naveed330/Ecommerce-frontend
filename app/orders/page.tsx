"use client";

import { useEffect, useState } from "react";
import { Col, Container, Form, Row, Table } from "react-bootstrap";
import { FiAlertTriangle, FiClock, FiDollarSign, FiPackage, FiRefreshCw } from "react-icons/fi";
import Sidebar from "@/components/sidebar/Sidebar";
import CommonButton from "@/components/commonButton/CommonButton";
import { errorMessage, useAuthConfig } from "../website/landing-page/cmsApi";
import OrderDetailModal, { OrderStatusPill } from "./OrderDetailModal";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  listAdminOrders,
  type AdminOrder,
  type AdminOrderQuery,
  type AdminOrderStats,
  type AdminOrderStatus,
} from "./ordersApi";
import "../roles/userRolesStyle.css";
import "../website/website-cms.css";
import "./orders.css";

const STATUSES = Object.keys(ORDER_STATUS_LABELS) as AdminOrderStatus[];

const money = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-AE", { style: "currency", currency }).format(amount || 0);

export default function AdminOrdersPage() {
  const authConfig = useAuthConfig();
  const [query, setQuery] = useState<AdminOrderQuery>({ page: 1, view: "active" });
  const [searchDraft, setSearchDraft] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [data, setData] = useState<{
    key: string;
    orders: AdminOrder[];
    total: number;
    totalPages: number;
    stats: AdminOrderStats | null;
  }>({ key: "", orders: [], total: 0, totalPages: 0, stats: null });
  const [error, setError] = useState("");
  const [openOrder, setOpenOrder] = useState<string | null>(null);
  const requestKey = JSON.stringify([query, refresh]);
  const loading = data.key !== requestKey;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery((current) =>
        current.search === (searchDraft.trim() || undefined)
          ? current
          : { ...current, page: 1, search: searchDraft.trim() || undefined },
      );
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchDraft]);

  useEffect(() => {
    let cancelled = false;
    listAdminOrders(authConfig, query)
      .then((result) => {
        if (cancelled) return;
        setData({
          key: requestKey,
          orders: result.orders,
          total: result.total,
          totalPages: result.totalPages,
          stats: result.stats,
        });
        setError("");
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setData((current) => ({ ...current, key: requestKey }));
        setError(errorMessage(loadError, "Failed to load orders."));
      });
    return () => {
      cancelled = true;
    };
  }, [authConfig, query, requestKey]);

  const setFilter = (patch: Partial<AdminOrderQuery>) => setQuery((current) => ({ ...current, page: 1, ...patch }));
  const stats = data.stats;
  const revenue = stats?.revenue[0];

  return (
    <Container fluid className="p-0">
      <Row className="g-0">
        <Col md={2} lg={2} className="p-0">
          <Sidebar />
        </Col>

        <Col md={10} lg={10} className="p-0">
          <div className="user-roles-content mt-3">
            <div className="page-header">
              <div className="page-header-content">
                <h1>Orders</h1>
                <p>Storefront orders, payments and fulfilment</p>
              </div>
              <CommonButton
                type="button"
                className="Common_add_button"
                leftIcon={<FiRefreshCw size={16} />}
                onClick={() => setRefresh((value) => value + 1)}
              >
                Refresh
              </CommonButton>
            </div>

            <div className="admin-order-stats">
              <button type="button" onClick={() => setFilter({ status: undefined })}>
                <FiClock />
                <span>
                  <small>Orders today</small>
                  <strong>{stats?.today ?? "—"}</strong>
                </span>
              </button>
              <button type="button" onClick={() => setFilter({ status: "CONFIRMED" })}>
                <FiPackage />
                <span>
                  <small>Awaiting fulfilment</small>
                  <strong>{stats?.awaitingFulfilment ?? "—"}</strong>
                </span>
              </button>
              <div>
                <FiDollarSign />
                <span>
                  <small>Paid revenue</small>
                  <strong>{revenue ? money(revenue.total, revenue.currency) : "—"}</strong>
                </span>
              </div>
              <div className={stats?.stockShortfall ? "is-warning" : undefined}>
                <FiAlertTriangle />
                <span>
                  <small>Stock shortfalls</small>
                  <strong>{stats?.stockShortfall ?? "—"}</strong>
                </span>
              </div>
            </div>

            <div className="admin-order-status-tabs">
              <button
                type="button"
                className={!query.status ? "is-active" : undefined}
                onClick={() => setFilter({ status: undefined })}
              >
                All
              </button>
              {STATUSES.map((status) => (
                <button
                  key={status}
                  type="button"
                  className={query.status === status ? "is-active" : undefined}
                  onClick={() => setFilter({ status })}
                >
                  {ORDER_STATUS_LABELS[status]}
                  {stats && <span>{stats.byStatus[status] ?? 0}</span>}
                </button>
              ))}
            </div>

            <div className="app-table-card mt-3">
              <div className="app-table-toolbar admin-order-toolbar">
                <span>
                  Orders: <strong>{data.total}</strong>
                </span>
                <div className="admin-order-filters">
                  <Form.Select
                    size="sm"
                    value={query.paymentMethod ?? ""}
                    onChange={(event) => setFilter({ paymentMethod: event.target.value || undefined })}
                  >
                    <option value="">All payment methods</option>
                    {Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Form.Select>
                  <Form.Select
                    size="sm"
                    value={query.paymentStatus ?? ""}
                    onChange={(event) => setFilter({ paymentStatus: event.target.value || undefined })}
                  >
                    <option value="">All payment states</option>
                    {["PENDING", "PROCESSING", "PAID", "FAILED", "CANCELLED", "REFUNDED"].map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </Form.Select>
                  <Form.Check
                    type="switch"
                    id="orders-show-abandoned"
                    label="Show abandoned card checkouts"
                    checked={query.view === "all"}
                    onChange={(event) => setFilter({ view: event.target.checked ? "all" : "active" })}
                  />
                  <Form.Control
                    size="sm"
                    placeholder="Order #, email, name, phone…"
                    value={searchDraft}
                    onChange={(event) => setSearchDraft(event.target.value)}
                  />
                </div>
              </div>

              {error && (
                <div className="app-alert is-error m-3" role="alert">
                  {error}
                </div>
              )}

              <div className="table-responsive">
                <Table hover className="app-table align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Date</th>
                      <th>Customer</th>
                      <th>Items</th>
                      <th>Total</th>
                      <th>Payment</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.orders.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="app-table-empty">
                          {loading ? "Loading…" : "No orders match these filters."}
                        </td>
                      </tr>
                    ) : (
                      data.orders.map((order) => (
                        <tr key={order.orderNumber} className="admin-order-row" onClick={() => setOpenOrder(order.orderNumber)}>
                          <td>
                            <button type="button" className="admin-order-link" onClick={() => setOpenOrder(order.orderNumber)}>
                              #{order.orderNumber}
                            </button>
                            {order.stockStatus === "SHORTFALL" && (
                              <FiAlertTriangle className="text-danger ms-1" title="Stock shortfall" />
                            )}
                          </td>
                          <td className="app-muted">{new Date(order.createdAt).toLocaleString()}</td>
                          <td>
                            <div>{order.shippingAddress.fullName}</div>
                            <small className="app-muted">{order.email}</small>
                          </td>
                          <td>{order.items.reduce((sum, item) => sum + item.quantity, 0)}</td>
                          <td>
                            <strong>{money(order.grandTotal, order.currency)}</strong>
                          </td>
                          <td>
                            <div>{PAYMENT_METHOD_LABELS[order.paymentMethod]}</div>
                            <small className={`admin-pay-state is-${order.paymentStatus.toLowerCase()}`}>
                              {order.paymentStatus}
                            </small>
                          </td>
                          <td>
                            <OrderStatusPill status={order.orderStatus} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </Table>
              </div>

              {data.totalPages > 1 && (
                <div className="cms-pagination">
                  <button
                    type="button"
                    disabled={(query.page ?? 1) <= 1}
                    onClick={() => setQuery((current) => ({ ...current, page: current.page - 1 }))}
                  >
                    Previous
                  </button>
                  <span>
                    Page {query.page} of {data.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={query.page >= data.totalPages}
                    onClick={() => setQuery((current) => ({ ...current, page: current.page + 1 }))}
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          </div>
        </Col>
      </Row>

      <OrderDetailModal
        orderNumber={openOrder}
        authConfig={authConfig}
        onClose={() => setOpenOrder(null)}
        onUpdated={() => setRefresh((value) => value + 1)}
      />
    </Container>
  );
}
