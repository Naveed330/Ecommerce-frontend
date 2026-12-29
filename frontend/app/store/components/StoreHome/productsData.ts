import type { Product } from "../ProductSection/ProductCard";

// Shared product data for the home page product sections.
// Kept separate from StoreHome so the CMS page builder can reference the same
// data by key without importing the whole StoreHome component tree.
const IMG = {
    midnight: "/store/images/new-arrival-bottle.png",
    midnightAlt: "/store/images/promo-perfumes-bottle.png",
    elegantOud: "/store/images/product-elegant-oud-hero.png",
    mood: "/store/images/best-seller-spray.png",
    bakhoor: "/store/images/promo-bakhoor-jar.png",
    giftCard: "/store/images/gift-card.png",
    trio: "/store/images/packages-set.png",
};

export const newArrival: Product[] = [
    { id: "na-1", name: "Mid Night", image: IMG.midnight, hoverImage: IMG.midnightAlt, price: 150, rating: 4.8, reviewCount: 126 },
    { id: "na-2", name: "Elegant Oud", image: IMG.elegantOud, price: 240, rating: 4.9, reviewCount: 88 },
    { id: "na-3", name: "Mood Air Freshener", image: IMG.mood, price: 95, rating: 4.6, reviewCount: 54 },
    { id: "na-4", name: "Royal Oud Bakhoor", image: IMG.bakhoor, price: 120, originalPrice: 160, rating: 4.7, reviewCount: 203 },
    { id: "na-5", name: "Mid Night 100ML", image: IMG.midnightAlt, hoverImage: IMG.midnight, price: 260, rating: 4.8, reviewCount: 41 },
    { id: "na-6", name: "Signature Trio", image: IMG.trio, price: 350, originalPrice: 520, rating: 4.9, reviewCount: 67 },
];

export const recommended: Product[] = [
    { id: "rec-1", name: "Royal Oud Bakhoor", image: IMG.bakhoor, price: 120, rating: 4.8, reviewCount: 312 },
    { id: "rec-2", name: "Mid Night", image: IMG.midnight, hoverImage: IMG.midnightAlt, price: 150, rating: 4.7, reviewCount: 98 },
    { id: "rec-3", name: "Elegant Oud", image: IMG.elegantOud, price: 240, rating: 4.9, reviewCount: 175 },
    { id: "rec-4", name: "Mood Air Freshener", image: IMG.mood, price: 75, originalPrice: 150, discountLabel: "-50%", rating: 4.6, reviewCount: 84 },
    { id: "rec-5", name: "Signature Trio", image: IMG.trio, price: 350, rating: 4.8, reviewCount: 61 },
    { id: "rec-6", name: "Gift Card", image: IMG.giftCard, price: 200, rating: 5, reviewCount: 230 },
];

export const bestSeller: Product[] = [
    { id: "bs-1", name: "Elegant Oud", image: IMG.elegantOud, price: 150, originalPrice: 300, rating: 4.9, reviewCount: 540 },
    { id: "bs-2", name: "Mid Night", image: IMG.midnightAlt, hoverImage: IMG.midnight, price: 120, originalPrice: 185, rating: 4.8, reviewCount: 412 },
    { id: "bs-3", name: "Mood Air Freshener", image: IMG.mood, price: 65, originalPrice: 95, rating: 4.7, reviewCount: 389 },
    { id: "bs-4", name: "Royal Oud Bakhoor", image: IMG.bakhoor, price: 85, originalPrice: 120, rating: 4.7, reviewCount: 295 },
    { id: "bs-5", name: "Signature Trio", image: IMG.trio, price: 260, originalPrice: 520, rating: 4.9, reviewCount: 270 },
];

export const packages: Product[] = [
    { id: "pk-1", name: "Signature Trio", image: IMG.trio, price: 350, originalPrice: 520, rating: 4.9, reviewCount: 96 },
    { id: "pk-2", name: "Oud Gift Card", image: IMG.giftCard, price: 200, rating: 5, reviewCount: 71 },
    { id: "pk-3", name: "Bakhoor & Oud Duo", image: IMG.bakhoor, hoverImage: IMG.elegantOud, price: 290, originalPrice: 360, rating: 4.7, reviewCount: 58 },
    { id: "pk-4", name: "Mid Night Gift Box", image: IMG.midnight, hoverImage: IMG.trio, price: 210, originalPrice: 280, rating: 4.8, reviewCount: 42 },
    { id: "pk-5", name: "Elegant Oud Collection", image: IMG.elegantOud, hoverImage: IMG.trio, price: 450, originalPrice: 690, rating: 4.9, reviewCount: 35 },
];

export const productsByKey: Record<string, Product[]> = {
    newArrival,
    recommended,
    bestSeller,
    packages,
};

// Every distinct demo product (first occurrence wins), used by search and the category index.
export const catalog: Product[] = Object.values(
    [...newArrival, ...recommended, ...bestSeller, ...packages].reduce<Record<string, Product>>(
        (acc, product) => {
            const key = product.name.toLowerCase();
            if (!acc[key]) acc[key] = product;
            return acc;
        },
        {}
    )
);

export type ProductsKey = keyof typeof productsByKey;
