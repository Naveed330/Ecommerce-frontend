"use client";

import React, { useMemo, useState } from "react";
import { FiAlertTriangle, FiLayers, FiLock, FiPackage } from "react-icons/fi";

import InventoryLayout from "../InventoryLayout";
import InventoryRecordsTable, { type InventoryColumn } from "../InventoryRecordsTable";
import InventoryBalanceSettingsModal from "../InventoryBalanceSettingsModal";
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
} from "../inventoryFormat";
import type { InventoryRecord } from "../../redux/slices/inventorySlice";

type StockStatus = "in" | "low" | "out";
type StockFilter = "all" | StockStatus;

const getQuantities = (row: InventoryRecord) => {
    const onHand = numberOf(pick(row, "quantity", "onHand", "onHandQuantity", "totalQuantity")) ?? 0;
    const reserved = numberOf(pick(row, "reservedQuantity", "reserved")) ?? 0;
    const available = numberOf(pick(row, "availableQuantity", "available")) ?? onHand - reserved;
    const reorderLevel = Math.max(
        numberOf(pick(row, "reorderLevel", "reorderPoint")) ?? 0,
        numberOf(pick(row, "lowStockThreshold")) ?? 0
    );

    return { onHand, reserved, available, reorderLevel };
};

const getStockStatus = (row: InventoryRecord): StockStatus => {
    const { available, reorderLevel } = getQuantities(row);
    if (available <= 0) return "out";
    if (reorderLevel !== undefined && available <= reorderLevel) return "low";
    return "in";
};

const statusBadge: Record<StockStatus, { label: string; className: string }> = {
    in: { label: "In stock", className: "app-status is-active" },
    low: { label: "Low stock", className: "app-chip is-gold" },
    out: { label: "Out of stock", className: "app-status is-inactive" },
};

const columns: InventoryColumn[] = [
    {
        key: "variant",
        header: "Product / Variant",
        render: (row) => {
            const variant = getVariantInfo(row);
            return (
                <div>
                    <span className="app-cell-title">{variant.name}</span>
                    <span className="app-cell-sub">
                        {[variant.product !== variant.name && variant.product, variant.sku && `SKU ${variant.sku}`]
                            .filter(Boolean)
                            .join(" · ") || "-"}
                    </span>
                </div>
            );
        },
    },
    {
        key: "warehouse",
        header: "Warehouse",
        render: (row) => {
            const warehouse = getWarehouseInfo(row);
            return (
                <div>
                    <span className="app-cell-title">{warehouse.name}</span>
                    {warehouse.code && <span className="app-cell-sub">{warehouse.code}</span>}
                </div>
            );
        },
    },
    {
        key: "onHand",
        header: "On Hand",
        align: "end",
        render: (row) => <strong>{formatNumber(getQuantities(row).onHand)}</strong>,
    },
    {
        key: "reserved",
        header: "Reserved",
        align: "end",
        render: (row) => formatNumber(getQuantities(row).reserved),
    },
    {
        key: "available",
        header: "Available",
        align: "end",
        render: (row) => (
            <strong className="inventory-qty-available">
                {formatNumber(getQuantities(row).available)}
            </strong>
        ),
    },
    {
        key: "status",
        header: "Status",
        render: (row) => {
            const badge = statusBadge[getStockStatus(row)];
            return <span className={badge.className}>{badge.label}</span>;
        },
    },
    {
        key: "updated",
        header: "Updated",
        render: (row) => (
            <span className="text-nowrap">
                {formatDateTime(pick(row, "updatedAt", "lastUpdated", "createdAt"))}
            </span>
        ),
    },
];

const InventoryStock = () => {
    const { items, isLoading, error, refresh } = useInventoryList("balances");
    const { mutate, isSubmitting } = useInventoryMutation();
    const [statusFilter, setStatusFilter] = useState<StockFilter>("all");
    const [selectedBalance, setSelectedBalance] = useState<InventoryRecord | null>(null);

    const updateThresholds = async (payload: Record<string, number>) => {
        const id = selectedBalance?._id ?? selectedBalance?.id;
        if (!id) throw new Error("Inventory balance ID is missing.");
        await mutate(`/inventory/balances/${id}`, "PATCH", payload);
        setSelectedBalance(null);
        await refresh();
    };

    const stats = useMemo(() => {
        return items.reduce(
            (totals, row) => {
                const { onHand, reserved } = getQuantities(row);
                const status = getStockStatus(row);
                return {
                    onHand: totals.onHand + onHand,
                    reserved: totals.reserved + reserved,
                    low: totals.low + (status === "low" ? 1 : 0),
                    out: totals.out + (status === "out" ? 1 : 0),
                };
            },
            { onHand: 0, reserved: 0, low: 0, out: 0 }
        );
    }, [items]);

    const filter = useMemo(
        () =>
            statusFilter === "all"
                ? undefined
                : (row: InventoryRecord) => getStockStatus(row) === statusFilter,
        [statusFilter]
    );

    const settingsColumn: InventoryColumn = {
        key: "settings",
        header: "Stock settings",
        render: (row) => (
            <button type="button" className="btn btn-sm btn-outline-dark" onClick={() => setSelectedBalance(row)}>
                Edit thresholds
            </button>
        ),
    };

    return (
        <InventoryLayout
            active="/inventory/stock"
            title="Inventory"
            description="On-hand, reserved and available quantities for every variant across warehouses."
            actions={<InventoryRefreshButton onClick={refresh} loading={isLoading} />}
        >
            <div className="app-stats">
                <div className="app-stat-card">
                    <span className="app-icon-tile"><FiPackage /></span>
                    <div>
                        <span>Stock records</span>
                        <strong>{formatNumber(items.length)}</strong>
                    </div>
                </div>
                <div className="app-stat-card">
                    <span className="app-icon-tile"><FiLayers /></span>
                    <div>
                        <span>Units on hand</span>
                        <strong>{formatNumber(stats.onHand)}</strong>
                    </div>
                </div>
                <div className="app-stat-card">
                    <span className="app-icon-tile"><FiLock /></span>
                    <div>
                        <span>Units reserved</span>
                        <strong>{formatNumber(stats.reserved)}</strong>
                    </div>
                </div>
                <div className="app-stat-card">
                    <span className="app-icon-tile is-danger"><FiAlertTriangle /></span>
                    <div>
                        <span>Low / out of stock</span>
                        <strong>
                            {formatNumber(stats.low)} / {formatNumber(stats.out)}
                        </strong>
                    </div>
                </div>
            </div>

            <InventoryRecordsTable
                rows={items}
                columns={[...columns, settingsColumn]}
                isLoading={isLoading}
                error={error}
                onRetry={refresh}
                filter={filter}
                hasExtraFilter={statusFilter !== "all"}
                onClearExtraFilter={() => setStatusFilter("all")}
                searchPlaceholder="Search by variant or SKU"
                emptyText="No stock balances found."
                toolbarExtra={
                    <select
                        className="inventory-filter-select"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value as StockFilter)}
                        aria-label="Filter by stock status"
                    >
                        <option value="all">All statuses</option>
                        <option value="in">In stock</option>
                        <option value="low">Low stock</option>
                        <option value="out">Out of stock</option>
                    </select>
                }
            />
            {selectedBalance && (
                <InventoryBalanceSettingsModal
                    key={String(selectedBalance._id ?? selectedBalance.id)}
                    balance={selectedBalance}
                    isSubmitting={isSubmitting}
                    onHide={() => setSelectedBalance(null)}
                    onSubmit={updateThresholds}
                />
            )}
        </InventoryLayout>
    );
};

export default InventoryStock;
