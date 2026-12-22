import axios from "axios";
import { getApiBase, type StoreProductSummary } from "@/app/website/landingPageTypes";

// Typed client for the public storefront API (/api/store, /api/customer).
// Customer calls take the JWT from the storeCustomer slice.

export interface ProductImage {
    url: string;
    alt?: string;
    sortOrder?: number;
}

export interface ProductListParams {
    search?: string;
    category?: string;
    /** Collection key (e.g. "new-arrival") or id. */
    collection?: string;
    brand?: string;
    sort?: "newest" | "price_asc" | "price_desc" | "rating" | "popular" | "discount" | "featured" | "name_asc" | "collection";
    page?: number;
    limit?: number;
    minPrice?: number;
    maxPrice?: number;
    freeDelivery?: boolean;
    expressDelivery?: boolean;
    onSale?: boolean;
    inStock?: boolean;
    featured?: boolean;
    minRating?: number;
    minDiscount?: number;
    ids?: string[];
    exclude?: string;
    includeCategoryPreviews?: boolean;
}

export interface CategoryPreview {
    _id: string;
    name: string;
    slug: string;
    products: StoreProductSummary[];
}

export interface ProductListResponse {
    products: StoreProductSummary[];
    total: number;
    page: number;
    totalPages: number;
    categoryPreviews?: CategoryPreview[];
    facets: {
        brands: { _id: string; name: string; slug?: string; count: number }[];
        price: { min: number; max: number };
    };
}

export interface VariantOption {
    attributeId: string;
    attributeName: string;
    label: string;
}

export interface StoreVariant {
    _id: string;
    sku: string;
    name: string;
    options: VariantOption[];
    images: ProductImage[];
    freeDelivery?: boolean;
    sellingPrice: number;
    discountPercentage?: number | null;
    saleStartsAt?: string | null;
    saleEndsAt?: string | null;
    compareAtPrice: number | null;
    stockSummary: { totalAvailable: number; status: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK" };
}

export interface StoreProductDetail {
    deliveryType?: "NORMAL" | "EXPRESS";
    freeDelivery?: boolean;
    _id: string;
    name: string;
    slug: string;
    shortDescription?: string;
    description?: string;
    images: ProductImage[];
    brand?: { _id: string; name: string; slug?: string } | null;
    categories?: { _id: string; name: string; slug: string }[];
    attributes: { name: string; displayValue: string }[];
    rating: number;
    reviewCount: number;
    paymentMethods: string[];
    stockSummary: { totalAvailable: number; status: string };
}

export interface ProductDetailResponse {
    product: StoreProductDetail;
    variants: StoreVariant[];
    variantOptions: { attributeId: string; name: string; values: string[] }[];
}

export interface ProductReview {
    _id: string;
    authorName: string;
    rating: number;
    title: string;
    comment: string;
    isVerifiedPurchase: boolean;
    createdAt: string;
}

export interface ReviewsResponse {
    summary: { average: number; count: number; distribution: Record<string, number> };
    reviews: ProductReview[];
    total: number;
    page: number;
    totalPages: number;
    myReview: ProductReview | null;
    verifiedBuyer: boolean;
}

export interface StoreCustomer {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    profileImage?: string | null;
    emailVerified: boolean;
}

export interface CustomerAddress {
    _id: string;
    firstName: string;
    lastName: string;
    addressLine1: string;
    addressLine2: string;
    city: string;
    state: string;
    country: string;
    postalCode: string;
    phone: string;
    isDefaultShipping: boolean;
}

export type AddressInput = Omit<CustomerAddress, "_id">;

export type OrderStatus =
    | "PENDING_PAYMENT"
    | "CONFIRMED"
    | "PROCESSING"
    | "SHIPPED"
    | "OUT_FOR_DELIVERY"
    | "DELIVERED"
    | "CANCELLED";

export interface OrderDetail {
    orderNumber: string;
    email: string;
    orderStatus: OrderStatus;
    paymentStatus: "PENDING" | "PROCESSING" | "PAID" | "FAILED" | "CANCELLED" | "REFUNDED";
    paymentMethod: "STRIPE" | "TABBY" | "TAMARA" | "PAYPAL" | "COD";
    paymentMethodType: string | null;
    currency: string;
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
    }[];
    subtotal: number;
    discount: number;
    promoCode: string | null;
    shipping: number;
    tax: number;
    paymentFee: number;
    grandTotal: number;
    shippingAddress: { fullName: string; phone: string; street: string; city: string; area: string; notes: string };
    statusHistory: { status: OrderStatus; note: string; at: string }[];
    fulfillment: { carrier: string; trackingNumber: string; shippedAt: string | null; deliveredAt: string | null };
    cancelledAt: string | null;
    cancelReason: string;
    canCancel: boolean;
    createdAt: string;
}

export const apiErrorMessage = (error: unknown, fallback = "Something went wrong. Please try again.") => {
    if (axios.isAxiosError(error)) {
        const data = error.response?.data as { message?: string } | undefined;
        return data?.message || (error.response ? fallback : "Unable to reach the store. Check your connection.");
    }
    return error instanceof Error ? error.message : fallback;
};

export const isUnauthorized = (error: unknown) => axios.isAxiosError(error) && error.response?.status === 401;

const api = (path: string) => `${getApiBase()}${path}`;
const bearer = (token?: string | null) => (token ? { headers: { Authorization: `Bearer ${token}` } } : {});

const toQuery = (params: ProductListParams) => {
    const query: Record<string, string> = {};
    for (const [key, value] of Object.entries(params)) {
        if (value === undefined || value === null || value === "" || value === false) continue;
        if (Array.isArray(value)) query[key] = value.join(",");
        else query[key] = String(value === true ? 1 : value);
    }
    return query;
};

/* ---------- Catalog ---------- */

export const fetchProducts = (params: ProductListParams = {}, signal?: AbortSignal) =>
    axios
        .get<ProductListResponse>(api("/store/products"), { params: toQuery(params), signal })
        .then((response) => response.data);

export const fetchProductDetail = (slug: string, signal?: AbortSignal) =>
    axios
        .get<ProductDetailResponse>(api(`/store/products/${encodeURIComponent(slug)}`), { signal })
        .then((response) => response.data);

export const fetchRelatedProducts = (slug: string, limit = 10) =>
    axios
        .get<{ products: StoreProductSummary[] }>(api(`/store/products/${encodeURIComponent(slug)}/related`), {
            params: { limit },
        })
        .then((response) => response.data.products);

/* ---------- Collections (New Arrival, Recommended, Packages…) ---------- */

export interface StoreCollection {
    _id: string;
    key: string;
    name: string;
    nameAr?: string;
    description?: string;
    descriptionAr?: string;
    layout: "carousel" | "grid";
    homeLimit: number;
    sort: string;
    products?: StoreProductSummary[];
}

export const fetchCollectionLinks = (signal: AbortSignal) =>
    axios
        .get<{ collections: StoreCollection[] }>(api("/store/collections"), { signal })
        .then((response) => response.data.collections ?? []);

/** Active home-page collections with their products, in admin order. */
export const fetchHomeCollections = (signal?: AbortSignal) =>
    axios
        .get<{ collections: StoreCollection[] }>(api("/store/collections"), {
            params: { home: 1, withProducts: 1 },
            signal,
        })
        .then((response) => response.data.collections ?? []);

export const fetchStoreCollection = (key: string, signal?: AbortSignal) =>
    axios
        .get<{ collection: StoreCollection }>(api(`/store/collections/${encodeURIComponent(key)}`), { signal })
        .then((response) => response.data.collection);

export const fetchReviews = (
    slug: string,
    params: { page?: number; sort?: "newest" | "highest" | "lowest"; rating?: number },
    token?: string | null,
) =>
    axios
        .get<ReviewsResponse>(api(`/store/products/${encodeURIComponent(slug)}/reviews`), {
            params,
            ...bearer(token),
        })
        .then((response) => response.data);

export const submitReview = (slug: string, body: { rating: number; title: string; comment: string }, token: string) =>
    axios
        .post<{ review: ProductReview; summary: { ratingAverage: number; ratingCount: number } }>(
            api(`/store/products/${encodeURIComponent(slug)}/reviews`),
            body,
            bearer(token),
        )
        .then((response) => response.data);

export const deleteMyReview = (slug: string, token: string) =>
    axios.delete(api(`/store/products/${encodeURIComponent(slug)}/reviews/mine`), bearer(token));

/* ---------- Customer account ---------- */

type AuthResponse = { token: string; customer: StoreCustomer };

export const loginCustomer = (email: string, password: string) =>
    axios.post<AuthResponse>(api("/customer/auth/login"), { email, password }).then((response) => response.data);

export const registerCustomer = (body: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    password: string;
}) => axios.post<AuthResponse>(api("/customer/auth/register"), body).then((response) => response.data);

export const fetchMe = (token: string) =>
    axios
        .get<{ customer: StoreCustomer }>(api("/customer/profile"), bearer(token))
        .then((response) => response.data.customer);

export const updateProfile = (token: string, body: { firstName: string; lastName: string; phone: string }) =>
    axios
        .put<{ customer: StoreCustomer }>(api("/customer/profile"), body, bearer(token))
        .then((response) => response.data.customer);

export const fetchAddresses = (token: string) =>
    axios
        .get<{ addresses: CustomerAddress[] }>(api("/customer/addresses"), bearer(token))
        .then((response) => response.data.addresses);

export const createAddress = (token: string, body: AddressInput) =>
    axios
        .post<{ address: CustomerAddress }>(api("/customer/addresses"), { ...body, type: "SHIPPING" }, bearer(token))
        .then((response) => response.data.address);

export const updateAddress = (token: string, id: string, body: Partial<AddressInput>) =>
    axios
        .put<{ address: CustomerAddress }>(api(`/customer/addresses/${id}`), body, bearer(token))
        .then((response) => response.data.address);

export const deleteAddress = (token: string, id: string) =>
    axios.delete(api(`/customer/addresses/${id}`), bearer(token));

/* ---------- Orders ---------- */

export const fetchMyOrders = (token: string, params: { page?: number; status?: string } = {}) =>
    axios
        .get<{ orders: OrderDetail[]; total: number; page: number; totalPages: number }>(api("/store/orders/mine"), {
            params,
            ...bearer(token),
        })
        .then((response) => response.data);

export const fetchMyOrder = (token: string, orderNumber: string) =>
    axios
        .get<{ order: OrderDetail }>(api(`/store/orders/mine/${encodeURIComponent(orderNumber)}`), bearer(token))
        .then((response) => response.data.order);

export const cancelMyOrder = (token: string, orderNumber: string, reason: string) =>
    axios
        .post<{ order: OrderDetail }>(
            api(`/store/orders/mine/${encodeURIComponent(orderNumber)}/cancel`),
            { reason },
            bearer(token),
        )
        .then((response) => response.data.order);

export const trackOrder = (orderNumber: string, email: string) =>
    axios
        .post<{ order: OrderDetail }>(api("/store/orders/track"), { orderNumber, email })
        .then((response) => response.data.order);
