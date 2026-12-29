"use client";

import React, { useMemo, useState } from "react";

import InventoryLayout from "../InventoryLayout";
import InventoryRecordsTable, { type InventoryColumn } from "../InventoryRecordsTable";
import InventoryRefreshButton from "../InventoryRefreshButton";
import useInventoryList from "../useInventoryList";
import useInventoryMutation from "../useInventoryMutation";
import {
    formatDateTime,
    formatNumber,
    getVariantInfo,
    getWarehouseInfo,
    numberOf,
    pick,
    textOf,
} from "../inventoryFormat";
import type { InventoryRecord } from "../../redux/slices/inventorySlice";

const getStatus = (row: InventoryRecord): string =>
    (textOf(pick(row, "status", "state")) || "UNKNOWN").toUpperCase();

const statusClass = (status: string) => {
    if (/ACTIVE|PENDING|HELD|RESERVED/.test(status)) return "app-chip is-gold";
    if (/FULFIL|COMMIT|CONSUM|COMPLETE|SHIPPED/.test(status)) return "app-status is-active";
    if (/RELEASE|CANCEL|EXPIRE|VOID/.test(status)) return "app-status is-inactive";
    return "app-status";
};

const formatStatus = (status: string) =>
    status.replace(/[_-]+/g, " ").toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());

const columns: InventoryColumn[] = [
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
        key: "quantity",
        header: "Quantity",
        align: "end",
        render: (row) => (
            <strong>{formatNumber(numberOf(pick(row, "quantity", "reservedQuantity", "qty")))}</strong>
        ),
    },
    {
        key: "status",
        header: "Status",
        render: (row) => {
            const status = getStatus(row);
            return <span className={statusClass(status)}>{formatStatus(status)}</span>;
        },
    },
    {
        key: "reference",
        header: "Reference",
        render: (row) =>
            textOf(pick(row, "orderNumber", "reference", "referenceId", "order", "orderId", "cart")) || (
                <span className="app-muted">-</span>
            ),
    },
    {
        key: "expires",
        header: "Expires",
        render: (row) => (
            <span className="text-nowrap">{formatDateTime(pick(row, "expiresAt", "expiryDate", "expiry"))}</span>
        ),
    },
    {
        key: "created",
        header: "Created",
        render: (row) => (
            <span className="text-nowrap">{formatDateTime(pick(row, "createdAt", "reservedAt", "date"))}</span>
        ),
    },
];

const InventoryReserved = () => {
    const { items, isLoading, error, refresh } = useInventoryList("reservations");
    const { mutate, isSubmitting, error: actionError } = useInventoryMutation();
    const [statusFilter, setStatusFilter] = useState("all");

    const handleAction = async (row: InventoryRecord, action: "release" | "fulfill" | "cancel") => {
        const id = String(row._id ?? row.id ?? "");
        if (!id) return;
        try {
            await mutate(`/inventory/reservations/${id}/${action}`);
            await refresh();
        } catch {
            // The mutation hook exposes the API error in the page alert.
        }
    };

    const actionColumn: InventoryColumn = {
        key: "actions",
        header: "Actions",
        render: (row) => {
            if (getStatus(row) !== "ACTIVE") return <span className="app-muted">-</span>;
            return (
                <div className="d-flex gap-2">
                    <button type="button" className="btn btn-sm btn-outline-dark" disabled={isSubmitting} onClick={() => void handleAction(row, "release")}>Release</button>
                    <button type="button" className="btn btn-sm btn-dark" disabled={isSubmitting} onClick={() => void handleAction(row, "fulfill")}>Fulfill</button>
                    <button type="button" className="btn btn-sm btn-outline-danger" disabled={isSubmitting} onClick={() => void handleAction(row, "cancel")}>Cancel</button>
                </div>
            );
        },
    };

    const statuses = useMemo(
        () => Array.from(new Set(items.map(getStatus))).sort(),
        [items]
    );

    const filter = useMemo(
        () => (statusFilter === "all" ? undefined : (row: InventoryRecord) => getStatus(row) === statusFilter),
        [statusFilter]
    );

    return (
        <InventoryLayout
            active="/inventory/reserved"
            title="Reservations"
            description="Stock held for pending orders and not yet available for sale."
            actions={<InventoryRefreshButton onClick={refresh} loading={isLoading} />}
        >
            {actionError && <div className="app-alert is-error" role="alert">{actionError}</div>}
            <InventoryRecordsTable
                rows={items}
                columns={[...columns, actionColumn]}
                isLoading={isLoading}
                error={error}
                onRetry={refresh}
                filter={filter}
                hasExtraFilter={statusFilter !== "all"}
                onClearExtraFilter={() => setStatusFilter("all")}
                searchPlaceholder="Search by variant, SKU or order"
                emptyText="No stock is currently reserved."
                toolbarExtra={
                    <select
                        className="inventory-filter-select"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        aria-label="Filter by reservation status"
                    >
                        <option value="all">All statuses</option>
                        {statuses.map((status) => (
                            <option key={status} value={status}>
                                {formatStatus(status)}
                            </option>
                        ))}
                    </select>
                }
            />
        </InventoryLayout>
    );
};

export default InventoryReserved;
