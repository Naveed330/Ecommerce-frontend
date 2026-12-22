/* eslint-disable @typescript-eslint/no-explicit-any */
import type { InventoryRecord } from "../redux/slices/inventorySlice";

// The inventory APIs may return populated objects or flat fields, so every getter checks both.

export const pick = (row: InventoryRecord, ...keys: string[]): any => {
    for (const key of keys) {
        const value = key.split(".").reduce<any>((current, part) => current?.[part], row);
        if (value !== undefined && value !== null && value !== "") return value;
    }
    return undefined;
};

export const textOf = (value: any): string => {
    if (value === undefined || value === null) return "";
    if (typeof value === "string" || typeof value === "number") return String(value);
    return value.name || value.label || value.title || value.code || value.sku || "";
};

export const numberOf = (value: any): number | undefined => {
    const numeric = typeof value === "string" ? Number(value) : value;
    return typeof numeric === "number" && !Number.isNaN(numeric) ? numeric : undefined;
};

export const getVariantInfo = (row: InventoryRecord) => {
    const variant = pick(row, "variant", "productVariant");
    const product = pick(row, "product", "variant.product", "productVariant.product");

    return {
        name:
            pick(row, "variantName") ||
            textOf(typeof variant === "object" ? variant : undefined) ||
            pick(row, "productName") ||
            textOf(typeof product === "object" ? product : undefined) ||
            "-",
        sku: pick(row, "sku", "variantSku", "variant.sku", "productVariant.sku") || "",
        product:
            pick(row, "productName") ||
            textOf(typeof product === "object" ? product : undefined) ||
            "",
    };
};

export const getWarehouseInfo = (row: InventoryRecord) => {
    const warehouse = pick(row, "warehouse", "warehouseId");

    return {
        name:
            pick(row, "warehouseName") ||
            textOf(typeof warehouse === "object" ? warehouse : undefined) ||
            "-",
        code: pick(row, "warehouseCode", "warehouse.code", "warehouseId.code") || "",
    };
};

const idOf = (value: any): string => {
    if (!value) return "";
    if (typeof value === "string" || typeof value === "number") return String(value);
    return String(value._id ?? value.id ?? "");
};

export const getWarehouseId = (row: InventoryRecord): string =>
    idOf(pick(row, "warehouse", "warehouseId"));

export const getVariantId = (row: InventoryRecord): string =>
    idOf(pick(row, "variant", "productVariant", "variantId"));

export const getProductId = (row: InventoryRecord): string =>
    idOf(
        pick(
            row,
            "product",
            "productId",
            "variant.product",
            "variant.productId",
            "productVariant.product",
            "productVariant.productId"
        )
    );

export const formatDateTime = (value: any): string => {
    if (!value) return "-";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? String(value)
        : date.toLocaleString(undefined, {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
};

export const formatNumber = (value: number | undefined): string =>
    value === undefined ? "-" : value.toLocaleString();

export const rowKey = (row: InventoryRecord, index: number): string =>
    String(row._id ?? row.id ?? index);

export const personOf = (value: any): string => {
    if (!value) return "";
    if (typeof value === "string") return value;
    const fullName = `${value.firstName || ""} ${value.lastName || ""}`.trim();
    return fullName || value.name || value.email || "";
};

/** Lower-cased text used by the table search box. */
export const searchText = (row: InventoryRecord): string => {
    const variant = getVariantInfo(row);
    const warehouse = getWarehouseInfo(row);

    return [
        variant.name,
        variant.sku,
        variant.product,
        warehouse.name,
        warehouse.code,
        textOf(pick(row, "type", "transactionType", "movementType")),
        textOf(pick(row, "status")),
        textOf(pick(row, "reference", "referenceId", "orderNumber", "order", "orderId")),
        textOf(pick(row, "reason", "note", "notes")),
    ]
        .join(" ")
        .toLowerCase();
};
