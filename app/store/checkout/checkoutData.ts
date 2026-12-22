export interface CheckoutItem {
    freeDelivery?: boolean;
    /** Cart line key — unique per product + variant. */
    id: string;
    /** Product id sent to the server, which re-prices every line. */
    productId: string;
    /** Catalog variant id; absent for the built-in demo products. */
    variantId?: string;
    name: string;
    image: string;
    /** Unit price in base AED (display only — the server total is authoritative). */
    price: number;
    quantity: number;
    size?: string;
}

/** Display-only VAT estimate shown until the server quote arrives. */
export const VAT_RATE = 0.14;

/** Display-only payment-method surcharges in AED; mirrors PAYMENT_FEES in the backend checkout service. */
export const PAYMENT_FEES: Partial<Record<"STRIPE" | "COD", number>> = {
    COD: 10,
};

// Legacy "Buy Now" links for the built-in demo product. Catalog products pass their details in the URL.
export const BUY_NOW_CATALOG: Record<string, Omit<CheckoutItem, "quantity" | "size">> = {
    "elegant-oud": {
        id: "elegant-oud",
        productId: "elegant-oud",
        name: "Elegant Oud",
        image: "/store/checkout/order-product.png",
        price: 150,
    },
};

export const GOVERNMENTS: Record<string, string[]> = {
    Cairo: ["Nasr City", "Heliopolis", "Maadi", "New Cairo", "Zamalek"],
    Giza: ["6th of October", "Sheikh Zayed", "Dokki", "Mohandessin", "Haram"],
    Alexandria: ["Smouha", "Sidi Gaber", "Miami", "Montaza", "Agami"],
    Dubai: ["Al Wasl", "Business Bay", "Dubai Marina", "Deira", "Jumeirah"],
    "Abu Dhabi": ["Al Reem Island", "Khalifa City", "Al Raha", "Corniche", "Yas Island"],
    Sharjah: ["Al Majaz", "Al Nahda", "Muwaileh", "Al Khan", "Al Taawun"],
};
