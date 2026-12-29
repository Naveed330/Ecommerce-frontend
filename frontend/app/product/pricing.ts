export interface PriceDraft {
    regular: string;
    discount: string;
    saleStartsAt?: string;
    saleDays?: string;
}

export interface SavedPrice {
    sellingPrice?: number;
    compareAtPrice?: number | null;
    discountPercentage?: number | null;
    saleStartsAt?: string | null;
    saleEndsAt?: string | null;
}

export const localDateTime = (date = new Date()) => {
    const offset = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

export function saleSchedule(draft: PriceDraft) {
    const days = Number(draft.saleDays || 0);
    return Number(draft.discount) > 0 && days && draft.saleStartsAt
        ? { saleDurationDays: days, saleStartsAt: new Date(draft.saleStartsAt).toISOString() }
        : { saleDurationDays: null, saleStartsAt: null };
}

export function priceDraft(price?: SavedPrice): PriceDraft {
    const current = price?.sellingPrice;
    const previous = price?.compareAtPrice;
    if (current !== undefined && previous != null && previous > current) {
        const percent = price?.discountPercentage ?? Math.round((previous - current) * 10000 / previous) / 100;
        const start = price?.saleStartsAt ? new Date(price.saleStartsAt) : null;
        const end = price?.saleEndsAt ? new Date(price.saleEndsAt) : null;
        return { regular: String(previous), discount: String(percent),
            saleStartsAt: start && Number.isFinite(start.getTime()) ? localDateTime(start) : "",
            saleDays: start && end ? String(Math.round((end.getTime() - start.getTime()) / 86400000)) : "" };
    }
    return { regular: String(current ?? ""), discount: "" };
}

export function calculatePrice({ regular, discount, saleDays, saleStartsAt }: PriceDraft) {
    const amount = Number(regular);
    const percent = Number(discount);
    const cents = Math.round(amount * 100);
    const basisPoints = Math.round(percent * 100);
    if (Number(discount) > 0 && saleDays && (!Number.isInteger(Number(saleDays)) || Number(saleDays) < 1 || Number(saleDays) > 3650 ||
        !saleStartsAt || !Number.isFinite(Date.parse(saleStartsAt)))) return null;
    if (!regular.trim() || !Number.isFinite(amount) || amount < 0 || amount !== cents / 100 ||
        !Number.isSafeInteger(cents * 10000) || !Number.isFinite(percent) ||
        percent < 0 || percent > 100 || percent !== basisPoints / 100) return null;

    return {
        regularPrice: amount,
        discountPercentage: percent,
        sellingPrice: Math.round(cents * (10000 - basisPoints) / 10000) / 100,
        compareAtPrice: percent > 0 ? amount : null,
    };
}
