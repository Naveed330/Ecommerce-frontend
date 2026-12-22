"use client";

import axios from "axios";
import { getApiBase } from "../website/landingPageTypes";

// Admin storefront-order API (GET/PATCH /api/admin/store-orders).

export type AdminOrderStatus =
  | "PENDING_PAYMENT"
  | "CONFIRMED"
  | "PROCESSING"
  | "SHIPPED"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";

export type AdminPaymentStatus = "PENDING" | "PROCESSING" | "PAID" | "FAILED" | "CANCELLED" | "REFUNDED";
export type AdminPaymentMethod = "STRIPE" | "TABBY" | "TAMARA" | "PAYPAL" | "COD";

export interface AdminOrder {
  _id: string;
  orderNumber: string;
  email: string;
  orderStatus: AdminOrderStatus;
  paymentStatus: AdminPaymentStatus;
  paymentMethod: AdminPaymentMethod;
  currency: string;
  customer: { _id: string; firstName: string; lastName: string; email: string; phone: string } | null;
  stockStatus: "NONE" | "RESERVING" | "RESERVED" | "SHORTFALL" | "ISSUED" | "RELEASED";
  payment: {
    provider: AdminPaymentMethod;
    status: string | null;
    paymentIntentId: string | null;
    paymentMethodType: string | null;
    lastError: string | null;
    paidAt: string | null;
  };
  items: {
    productId: string | null;
    variantId: string | null;
    slug: string;
    name: string;
    variantLabel: string;
    image: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
    allocations: { warehouse: { _id: string; name?: string; code?: string }; quantity: number }[];
  }[];
  subtotal: number;
  discount: number;
  promoCode: string | null;
  shipping: number;
  tax: number;
  paymentFee: number;
  grandTotal: number;
  shippingAddress: { fullName: string; phone: string; street: string; city: string; area: string; notes: string };
  statusHistory: { status: AdminOrderStatus; note: string; actor: string; at: string }[];
  fulfillment: { carrier: string; trackingNumber: string; shippedAt: string | null; deliveredAt: string | null };
  cancelReason: string;
  nextStatuses: AdminOrderStatus[];
  createdAt: string;
}

export interface AdminOrderStats {
  byStatus: Record<AdminOrderStatus, number>;
  today: number;
  awaitingFulfilment: number;
  stockShortfall: number;
  revenue: { currency: string; total: number; orders: number }[];
}

export interface StoreDashboardSummary {
  stats: {
    totalOrders: number;
    today: number;
    paidOrders: number;
    pendingPayments: number;
    awaitingFulfilment: number;
    stockShortfall: number;
    activeProducts: number;
    customers: number;
    byStatus: Record<AdminOrderStatus, number>;
    revenue: { currency: string; total: number; orders: number }[];
    dailySales: {
      date: string;
      orders: number;
      revenue: { currency: string; total: number }[];
    }[];
  };
  recentOrders: {
    _id: string;
    orderNumber: string;
    customerName: string;
    orderStatus: AdminOrderStatus;
    paymentStatus: AdminPaymentStatus;
    currency: string;
    grandTotal: number;
    createdAt: string;
  }[];
}

export interface AdminOrderQuery {
  page: number;
  status?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  search?: string;
  view?: "active" | "all";
}

type Config = { headers: { Authorization: string } };

const base = () => `${getApiBase()}/admin/store-orders`;

export const ORDER_STATUS_LABELS: Record<AdminOrderStatus, string> = {
  PENDING_PAYMENT: "Awaiting payment",
  CONFIRMED: "Confirmed",
  PROCESSING: "Processing",
  SHIPPED: "Shipped",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export const PAYMENT_METHOD_LABELS: Record<AdminPaymentMethod, string> = {
  STRIPE: "Card / Wallet (Stripe)",
  TABBY: "Tabby",
  TAMARA: "Tamara",
  PAYPAL: "PayPal",
  COD: "Cash on delivery",
};

export const listAdminOrders = (config: Config, query: AdminOrderQuery) =>
  axios
    .get<{ orders: AdminOrder[]; total: number; page: number; totalPages: number; stats: AdminOrderStats }>(base(), {
      ...config,
      params: { ...query, limit: 20 },
    })
    .then((response) => response.data);

export const getStoreDashboardSummary = (config: Config) =>
  axios
    .get<StoreDashboardSummary>(`${base()}/dashboard/summary`, config)
    .then((response) => response.data);

export const getAdminOrder = (config: Config, orderNumber: string) =>
  axios
    .get<{ order: AdminOrder }>(`${base()}/${encodeURIComponent(orderNumber)}`, config)
    .then((response) => response.data.order);

export const updateAdminOrderStatus = (
  config: Config,
  orderNumber: string,
  body: { status: AdminOrderStatus; note?: string; carrier?: string; trackingNumber?: string },
) =>
  axios
    .patch<{ order: AdminOrder }>(`${base()}/${encodeURIComponent(orderNumber)}/status`, body, config)
    .then((response) => response.data.order);

export const markAdminOrderPaid = (config: Config, orderNumber: string, note?: string) =>
  axios
    .post<{ order: AdminOrder }>(`${base()}/${encodeURIComponent(orderNumber)}/mark-paid`, { note }, config)
    .then((response) => response.data.order);
