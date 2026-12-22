"use client";

import React, { useMemo, useState } from "react";

import InventoryLayout from "../InventoryLayout";
import InventoryRecordsTable, { type InventoryColumn } from "../InventoryRecordsTable";
import InventoryRefreshButton from "../InventoryRefreshButton";
import useInventoryList from "../useInventoryList";
import {
    formatDateTime,
    formatNumber,
    getVariantInfo,
    getWarehouseInfo,
    numberOf,
    personOf,
    pick,
    textOf,
} from "../inventoryFormat";
import type { InventoryRecord } from "../../redux/slices/inventorySlice";

const OUTBOUND_TYPES = new Set([
    "SALE",
    "PURCHASE_RETURN",
    "TRANSFER_OUT",
    "DAMAGE",
    "LOSS",
]);

const getType = (row: InventoryRecord): string =>
    textOf(pick(row, "type", "transactionType", "movementType", "action")) || "OTHER";

// Positive for stock coming in, negative for stock going out.
const getSignedQuantity = (row: InventoryRecord): number | undefined => {
    const quantity = numberOf(pick(row, "quantity", "quantityChange", "change", "delta", "qty"));
    if (quantity === undefined) return undefined;
    if (quantity < 0) return quantity;
    return OUTBOUND_TYPES.has(getType(row).toUpperCase()) ? -quantity : quantity;
};

const formatType = (type: string) =>
    type.replace(/[_-]+/g, " ").toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());

const columns: InventoryColumn[] = [
    {
        key: "date",
        header: "Date",
        render: (row) => (
            <span className="text-nowrap">
                {formatDateTime(pick(row, "createdAt", "date", "transactionDate", "timestamp"))}
            </span>
        ),
    },
    {
        key: "variant",
        header: "Product / Variant",
        render: (row) => {
            const variant = getVariantInfo(row);
            return (
                <div>
                    <span className="app-cell-title">{variant.name}</span>
                    {variant.sku && <span className="app-cell-sub">SKU {variant.sku}</span>}
                </div>
            );
        },
    },
    {
        key: "warehouse",
        header: "Warehouse",
        render: (row) => getWarehouseInfo(row).name,
    },
    {
        key: "type",
        header: "Type",
        render: (row) => {
            const type = getType(row);
            const signed = getSignedQuantity(row);
            const tone = signed === undefined ? "" : signed < 0 ? "is-out" : "is-in";
            return <span className={`inventory-type-chip ${tone}`}>{formatType(type)}</span>;
        },
    },
    {
        key: "quantity",
        header: "Quantity",
        align: "end",
        render: (row) => {
            const signed = getSignedQuantity(row);
            if (signed === undefined) return <span className="app-muted">-</span>;
            return (
                <strong className={signed < 0 ? "inventory-qty-out" : "inventory-qty-in"}>
                    {signed > 0 ? "+" : ""}
                    {formatNumber(signed)}
                </strong>
            );
        },
    },
    {
        key: "balance",
        header: "Balance After",
        align: "end",
        render: (row) =>
            formatNumber(numberOf(pick(row, "balanceAfter", "quantityAfter", "newQuantity", "runningBalance"))),
    },
    {
        key: "reference",
        header: "Reference / Reason",
        render: (row) => {
            const referenceType = textOf(pick(row, "referenceType"));
            const referenceId = textOf(pick(row, "reference", "referenceId", "referenceNumber", "orderNumber", "order"));
            const reason = textOf(pick(row, "reason", "note", "notes", "description"));
            if (!referenceType && !referenceId && !reason) return <span className="app-muted">-</span>;
            return (
                <div>
                    {(referenceType || referenceId) && (
                        <span className="app-cell-title">
                            {[referenceType, referenceId].filter(Boolean).join(" · ")}
                        </span>
                    )}
                    {reason && <span className="app-cell-sub">{reason}</span>}
                </div>
            );
        },
    },
    {
        key: "by",
        header: "By",
        render: (row) =>
            personOf(pick(row, "createdBy", "performedBy", "user")) || <span className="app-muted">-</span>,
    },
];

const InventoryMovements = () => {
    const { items, isLoading, error, refresh } = useInventoryList("transactions");
    const [typeFilter, setTypeFilter] = useState("all");

    const types = useMemo(
        () => Array.from(new Set(items.map(getType))).sort(),
        [items]
    );

    const filter = useMemo(
        () => (typeFilter === "all" ? undefined : (row: InventoryRecord) => getType(row) === typeFilter),
        [typeFilter]
    );

    return (
        <InventoryLayout
            active="/inventory/movements"
            title="Stock Movements"
            description="Every stock change in and out of your warehouses, with its source and reason."
            actions={<InventoryRefreshButton onClick={refresh} loading={isLoading} />}
        >
            <InventoryRecordsTable
                rows={items}
                columns={columns}
                isLoading={isLoading}
                error={error}
                onRetry={refresh}
                filter={filter}
                hasExtraFilter={typeFilter !== "all"}
                onClearExtraFilter={() => setTypeFilter("all")}
                searchPlaceholder="Search by variant, SKU or reference"
                emptyText="No stock movements recorded yet."
                toolbarExtra={
                    <select
                        className="inventory-filter-select"
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                        aria-label="Filter by movement type"
                    >
                        <option value="all">All types</option>
                        {types.map((type) => (
                            <option key={type} value={type}>
                                {formatType(type)}
                            </option>
                        ))}
                    </select>
                }
            />
        </InventoryLayout>
    );
};

export default InventoryMovements;
