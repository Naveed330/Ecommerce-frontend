import type { Product } from "../components/ProductSection/ProductCard";

type SalePrice = Pick<Product, "price" | "originalPrice" | "saleStartsAt" | "saleEndsAt" | "discountPercentage">;

export function isActiveDiscount(price: SalePrice, now: number) {
  const start = price.saleStartsAt ? Date.parse(price.saleStartsAt) : -Infinity;
  const end = price.saleEndsAt ? Date.parse(price.saleEndsAt) : Infinity;
  return price.originalPrice !== undefined && price.originalPrice > price.price && start <= now && now < end;
}

/** Keep a product in sales only while at least one of its variants has an active discount. */
export function activeSaleProduct(product: Product, now: number): Product | null {
  const variant = product.variants?.filter((entry) => isActiveDiscount(entry, now))
    .sort((a, b) => a.price - b.price)[0];
  if (variant) return {
    ...product, variantId: variant.id, price: variant.price, originalPrice: variant.originalPrice,
    discountPercentage: variant.discountPercentage, saleStartsAt: variant.saleStartsAt, saleEndsAt: variant.saleEndsAt,
  };
  return isActiveDiscount(product, now) ? product : null;
}

export const saleDeadlines = (products: Product[]) => products.flatMap((product) => [
  product.saleStartsAt, product.saleEndsAt,
  ...(product.variants ?? []).flatMap((variant) => [variant.saleStartsAt, variant.saleEndsAt]),
]);
