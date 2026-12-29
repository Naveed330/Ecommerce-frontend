/* eslint-disable @typescript-eslint/no-explicit-any */

export interface VariantAttributeRef {
    attribute: string;
    option: string;
}

export interface VariantAttributeKey {
    id: string;
    name: string;
    /** True when this product's existing variants already use the attribute. */
    required: boolean;
    options: { value: string; label: string }[];
}

export interface VariantImage {
    _id?: string;
    url: string;
    alt?: string;
    sortOrder?: number;
}

export interface VariantWarehouseStock {
    warehouse: string;
    warehouseName?: string;
    quantity: number;
    unitCost?: number;
    reason?: string;
}

export interface EditableVariant {
    _id?: string;
    name?: string;
    sku?: string;
    barcode?: string;
    sellingPrice?: number;
    discountPercentage?: number | null;
    saleStartsAt?: string | null;
    saleEndsAt?: string | null;
    costPrice?: number;
    compareAtPrice?: number;
    weight?: number;
    weightUnit?: string;
    status?: string;
    attributes: VariantAttributeRef[];
    images?: VariantImage[];
    warehouses?: VariantWarehouseStock[];
}

// API fields may be populated objects ({ _id, name/label }) or plain ids/strings.
export const idOf = (value: any): string => {
    if (value && typeof value === "object") return value._id || value.id || "";
    return value ? String(value) : "";
};

export const textOf = (value: any): string => {
    if (value == null) return "";
    if (typeof value === "string" || typeof value === "number") return String(value);
    return value.label || value.name || value.value || "";
};

export const normalizeVariantAttributes = (variant: any): VariantAttributeRef[] =>
    (variant?.attributes ?? [])
        .map((item: any) => ({
            attribute: idOf(item?.attribute),
            option: idOf(item?.option),
        }))
        .filter((item: VariantAttributeRef) => item.attribute && item.option);

export const getCombinationKey = (attributes: VariantAttributeRef[]): string =>
    attributes
        .map((item) => `${item.attribute}:${item.option}`)
        .sort()
        .join("|");

export const toEditableVariant = (variant: any): EditableVariant => ({
    _id: variant?._id,
    name: variant?.name,
    sku: variant?.sku,
    barcode: variant?.barcode,
    sellingPrice: variant?.sellingPrice,
    discountPercentage: variant?.discountPercentage,
    saleStartsAt: variant?.saleStartsAt,
    saleEndsAt: variant?.saleEndsAt,
    costPrice: variant?.costPrice,
    compareAtPrice: variant?.compareAtPrice,
    weight: variant?.weight,
    weightUnit: variant?.weightUnit,
    status: variant?.status,
    attributes: normalizeVariantAttributes(variant),
    images: [...(variant?.images ?? [])]
        .filter((image: any) => image?.url)
        .sort((a: any, b: any) => (a?.sortOrder ?? 0) - (b?.sortOrder ?? 0))
        .map((image: any) => ({
            _id: image?._id,
            url: image.url,
            alt: image?.alt,
            sortOrder: image?.sortOrder,
        })),
    // The details API reports stock as variant.stock.warehouses[{ warehouseId, quantity, ... }].
    warehouses: (variant?.stock?.warehouses ?? variant?.warehouses ?? [])
        .map((item: any) => ({
            warehouse: idOf(item?.warehouseId ?? item?.warehouse),
            warehouseName: item?.warehouseName || textOf(item?.warehouse),
            quantity: Number(item?.quantity ?? 0),
            unitCost: item?.unitCost,
            reason: item?.reason,
        }))
        .filter((item: VariantWarehouseStock) => item.warehouse),
});

/**
 * Every attribute in the catalog with all of its options. Attributes already used by this
 * product's variants come first and are marked required; options seen only on variants are kept too.
 */
export const buildAttributeKeys = (variants: any[], attributeCatalog: any[]): VariantAttributeKey[] => {
    type Entry = { id: string; name: string; required: boolean; options: Map<string, string> };
    const keys = new Map<string, Entry>();

    variants.forEach((variant) => {
        (variant?.attributes ?? []).forEach((item: any) => {
            const attributeId = idOf(item?.attribute);
            const optionId = idOf(item?.option);
            if (!attributeId) return;

            const entry = keys.get(attributeId) ?? {
                id: attributeId,
                name: textOf(item?.attribute && typeof item.attribute === "object" ? item.attribute : ""),
                required: true,
                options: new Map<string, string>(),
            };

            if (optionId) {
                entry.options.set(
                    optionId,
                    textOf(item?.displayValue) || textOf(item?.option) || optionId
                );
            }

            keys.set(attributeId, entry);
        });
    });

    attributeCatalog.forEach((attribute: any) => {
        const attributeId = idOf(attribute);
        if (!attributeId) return;

        const entry = keys.get(attributeId) ?? {
            id: attributeId,
            name: "",
            required: false,
            options: new Map<string, string>(),
        };

        if (!entry.name) entry.name = attribute?.name || "";

        (attribute?.options ?? []).forEach((option: any, index: number) => {
            const optionId =
                typeof option === "string" ? option : option?._id || option?.id || option?.value || `option-${index}`;

            if (!entry.options.has(optionId)) {
                entry.options.set(optionId, textOf(option) || optionId);
            }
        });

        keys.set(attributeId, entry);
    });

    return Array.from(keys.values())
        // Optional attributes with no options can't be selected, so leave them out.
        .filter((entry) => entry.required || entry.options.size > 0)
        .sort((a, b) => Number(b.required) - Number(a.required))
        .map((entry) => ({
            id: entry.id,
            name: entry.name || "Attribute",
            required: entry.required,
            options: Array.from(entry.options, ([value, label]) => ({ value, label })),
        }));
};
