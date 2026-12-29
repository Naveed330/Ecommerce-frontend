import axios from "axios";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { getApiBase } from "@/app/website/landingPageTypes";

export interface CheckoutLineInput {
    productId: string;
    variantId?: string;
    variantLabel?: string;
    quantity: number;
}

export interface CheckoutTotals {
    subtotal: number;
    discount: number;
    shipping: number;
    tax: number;
    /** Payment-method surcharge (e.g. the cash-on-delivery fee). */
    paymentFee: number;
    grandTotal: number;
}

export interface CheckoutQuoteItem {
    freeDelivery?: boolean;
    productId: string;
    name: string;
    variantLabel: string;
    image: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
    /** False when the product no longer exists or is out of stock. */
    available: boolean;
    reason: "unavailable" | "out_of_stock" | null;
    /** Checkout methods this line can be paid with. */
    paymentMethods: StorePaymentMethod[];
    /** True when the line is counted in the totals for the quoted payment method. */
    included: boolean;
}

export interface CheckoutQuote {
    currency: string;
    taxDetails?: { rate: number; taxableAmount: number; includedInPrices: boolean };
    paymentMethod: StorePaymentMethod | null;
    promo: { code: string | null; status: "none" | "applied" | "invalid" };
    totals: CheckoutTotals;
    /** Every requested line, in the same order as the request. */
    items: CheckoutQuoteItem[];
}

export interface PaymentSession extends CheckoutQuote {
    orderNumber: string;
    accessToken: string;
    clientSecret: string;
    publishableKey: string;
}

export interface ShippingDetails {
    fullName: string;
    phone: string;
    street: string;
    country?: string;
    city: string;
    area?: string;
    notes: string;
}

export type StorePaymentStatus = "PENDING" | "PROCESSING" | "PAID" | "FAILED" | "CANCELLED" | "REFUNDED";
export type OfflinePaymentMethod = "COD";
export type StorePaymentMethod = "STRIPE" | OfflinePaymentMethod;
export type PersistedStorePaymentMethod = StorePaymentMethod | "TABBY" | "TAMARA" | "PAYPAL";

export interface StoreOrder {
    orderNumber: string;
    email: string;
    orderStatus: "PENDING_PAYMENT" | "CONFIRMED" | "PROCESSING" | "SHIPPED" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED";
    paymentStatus: StorePaymentStatus;
    paymentMethod: PersistedStorePaymentMethod;
    currency: string;
    items: { name: string; variantLabel: string; image: string; unitPrice: number; quantity: number; lineTotal: number }[];
    subtotal: number;
    discount: number;
    shipping: number;
    tax: number;
    paymentFee: number;
    grandTotal: number;
    shippingAddress: ShippingDetails;
    paymentError: string | null;
    paidAt: string | null;
}

export class CheckoutApiError extends Error {
    status: number;
    unavailable: string[];
    outOfStock: string[];

    constructor(message: string, status = 0, unavailable: string[] = [], outOfStock: string[] = []) {
        super(message);
        this.status = status;
        this.unavailable = unavailable;
        this.outOfStock = outOfStock;
    }
}

const toCheckoutError = (error: unknown): CheckoutApiError => {
    if (axios.isAxiosError(error)) {
        const data = (error.response?.data ?? {}) as { message?: string; unavailable?: string[]; outOfStock?: string[] };
        return new CheckoutApiError(
            data.message || error.message,
            error.response?.status ?? 0,
            data.unavailable ?? [],
            data.outOfStock ?? [],
        );
    }
    return new CheckoutApiError(error instanceof Error ? error.message : "Unexpected error");
};

const checkoutUrl = (path: string) => `${getApiBase()}/store/checkout${path}`;
// Signed-in shoppers send their token so the order is saved to their account.
const authConfig = (token?: string | null) => (token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);


export const fetchCheckoutQuote = (
    items: CheckoutLineInput[],
    promoCode: string,
    paymentMethod: StorePaymentMethod,
) =>
    axios
        .post<CheckoutQuote>(checkoutUrl("/quote"), { items, promoCode, paymentMethod })
        .then((response) => response.data)
        .catch((error: unknown) => {
            throw toCheckoutError(error);
        });

export const createPaymentSession = (payload: {
    items: CheckoutLineInput[];
    promoCode: string;
    email: string;
    shippingAddress: ShippingDetails;
    orderNumber?: string;
    accessToken?: string;
}, customerToken?: string | null): Promise<PaymentSession> =>
    axios.post<CheckoutQuote & { orderNumber: string; accessToken: string }>(
        checkoutUrl("/prepare"), payload, authConfig(customerToken),
    ).then(async ({ data: order }) => {
        const { data: payment } = await axios.post<Pick<PaymentSession, "clientSecret" | "publishableKey">>(
            checkoutUrl("/payment-intent"), { orderNumber: order.orderNumber },
            { headers: { "X-Order-Token": order.accessToken } },
        );
        return { ...order, ...payment };
    }).catch((error: unknown) => {
        throw toCheckoutError(error);
    });

/** Cash-on-delivery orders are recorded now and collected by the courier. */
export const placeOfflineOrder = (payload: {
    paymentMethod: OfflinePaymentMethod;
    items: CheckoutLineInput[];
    promoCode: string;
    email: string;
    shippingAddress: ShippingDetails;
    orderNumber?: string;
    accessToken?: string;
}, customerToken?: string | null) =>
    axios
        .post<CheckoutQuote & { orderNumber: string; accessToken: string; order: StoreOrder }>(
            checkoutUrl("/orders"),
            payload,
            authConfig(customerToken),
        )
        .then((response) => response.data)
        .catch((error: unknown) => {
            throw toCheckoutError(error);
        });

export const fetchStoreOrder = (orderNumber: string, token: string) =>
    axios
        .get<{ order: StoreOrder }>(checkoutUrl(`/orders/${encodeURIComponent(orderNumber)}`), { headers: { "X-Order-Token": token } })
        .then((response) => response.data.order)
        .catch((error: unknown) => {
            throw toCheckoutError(error);
        });

const orderAccess = new Map<string, string>();
export function rememberOrderAccess(orderNumber: string, token: string) {
    orderAccess.set(orderNumber, token);
    try { window.sessionStorage.setItem(`oudwood:order-access:${orderNumber}`, token); } catch { /* In-memory fallback */ }
}

export function readOrderAccess(orderNumber: string) {
    try { return window.sessionStorage.getItem(`oudwood:order-access:${orderNumber}`) || orderAccess.get(orderNumber) || ""; }
    catch { return orderAccess.get(orderNumber) || ""; }
}

// Cart lines that went into an order. Lines the chosen payment method couldn't pay for stay in the bag,
// so the result page removes exactly these keys instead of clearing the cart.
const orderedLinesKey = (orderNumber: string) => `oudwood:ordered-lines:${orderNumber}`;

export const rememberOrderedLines = (orderNumber: string, cartKeys: string[]) => {
    try {
        window.sessionStorage.setItem(orderedLinesKey(orderNumber), JSON.stringify(cartKeys));
    } catch {
        // Storage can be unavailable (private mode); the result page falls back to clearing the bag.
    }
};

export const takeOrderedLines = (orderNumber: string): string[] | null => {
    try {
        const raw = window.sessionStorage.getItem(orderedLinesKey(orderNumber));
        if (raw === null) return null;
        window.sessionStorage.removeItem(orderedLinesKey(orderNumber));
        const parsed: unknown = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.filter((key): key is string => typeof key === "string") : null;
    } catch {
        return null;
    }
};

// loadStripe must only run once per key; Elements breaks if it receives a new promise each render.
const stripeByKey = new Map<string, Promise<Stripe | null>>();

export const getStripeClient = (publishableKey: string) => {
    if (!stripeByKey.has(publishableKey)) stripeByKey.set(publishableKey, loadStripe(publishableKey));
    return stripeByKey.get(publishableKey)!;
};
