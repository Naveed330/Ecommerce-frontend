"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FiAlertTriangle, FiLayers, FiLock, FiPackage } from "react-icons/fi";
import { useSelector } from "react-redux";

import InventoryLayout from "../InventoryLayout";
import InventoryRecordsTable, { type InventoryColumn } from "../InventoryRecordsTable";
import InventoryRefreshButton from "../InventoryRefreshButton";
import {
    formatDateTime,
    formatNumber,
    getVariantInfo,
    getWarehouseInfo,
    numberOf,
    pick,
} from "../inventoryFormat";
import { requestInventory } from "../inventoryApi";
import type { InventoryRecord } from "../../redux/slices/inventorySlice";
import type { RootState } from "../../redux/store";

interface DashboardData {
    metrics: {
        stockRecords: number;
        trackedVariants: number;
        warehouses: number;
        totalOnHand: number;
        totalReserved: number;
        totalAvailable: number;
        lowStockCount: number;
        outOfStockCount: number;
    };
    lowStockItems: InventoryRecord[];
    recentTransactions: InventoryRecord[];
}

const emptyDashboard: DashboardData = {
    metrics: {
        stockRecords: 0,
        trackedVariants: 0,
        warehouses: 0,
        totalOnHand: 0,
        totalReserved: 0,
        totalAvailable: 0,
        lowStockCount: 0,
        outOfStockCount: 0,
    },
    lowStockItems: [],
    recentTransactions: [],
};

const lowStockColumns: InventoryColumn[] = [
    {
        key: "product",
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
    { key: "warehouse", header: "Warehouse", render: (row) => getWarehouseInfo(row).name },
    {
        key: "available",
        header: "Available",
        align: "end",
        render: (row) => <strong className="inventory-qty-out">{formatNumber(numberOf(pick(row, "availableQuantity")))}</strong>,
    },
    {
        key: "reorder",
        header: "Reorder at",
        align: "end",
        render: (row) => formatNumber(Math.max(
            numberOf(pick(row, "reorderLevel")) ?? 0,
            numberOf(pick(row, "lowStockThreshold")) ?? 0
        )),
    },
];

const movementColumns: InventoryColumn[] = [
    {
        key: "date",
        header: "Date",
        render: (row) => formatDateTime(pick(row, "createdAt")),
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
    { key: "warehouse", header: "Warehouse", render: (row) => getWarehouseInfo(row).name },
    {
        key: "type",
        header: "Type",
        render: (row) => String(pick(row, "type") || "Movement").replace(/[_-]+/g, " "),
    },
    {
        key: "quantity",
        header: "Quantity",
        align: "end",
        render: (row) => {
            const quantity = numberOf(pick(row, "quantity"));
            if (quantity === undefined) return "-";
            return <strong className={quantity < 0 ? "inventory-qty-out" : "inventory-qty-in"}>{quantity > 0 ? "+" : ""}{formatNumber(quantity)}</strong>;
        },
    },
];

const InventoryDashboard = () => {
    const token = useSelector((state: RootState) => state.auth.user?.token);
    const [data, setData] = useState(emptyDashboard);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const refresh = useCallback(async () => {
        if (!token) {
            setError("Authentication token not found");
            return;
        }

        setIsLoading(true);
        setError(null);
        try {
            setData(await requestInventory<DashboardData>(token, "/inventory/dashboard"));
        } catch (requestError: unknown) {
            setError(requestError instanceof Error ? requestError.message : "Failed to fetch inventory dashboard");
        } finally {
            setIsLoading(false);
        }
    }, [token]);

    useEffect(() => {
        // Fetching from this effect is intentional; refresh manages the local loading and error state.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (token) void refresh();
    }, [refresh, token]);

    const stats = data.metrics;

    return (
        <InventoryLayout
            active="/inventory/dashboard"
            title="Inventory Dashboard"
            description="Live stock health, low-stock alerts and the latest movements across your warehouses."
            actions={<InventoryRefreshButton onClick={() => void refresh()} loading={isLoading} />}
        >
            {error && (
                <div className="app-alert is-error" role="alert">
                    <FiAlertTriangle />
                    <span>{error}</span>
                </div>
            )}

            <div className="app-stats">
                <div className="app-stat-card">
                    <span className="app-icon-tile"><FiPackage /></span>
                    <div><span>Stock records</span><strong>{formatNumber(stats.stockRecords)}</strong></div>
                </div>
                <div className="app-stat-card">
                    <span className="app-icon-tile"><FiLayers /></span>
                    <div><span>Units on hand / available</span><strong>{formatNumber(stats.totalOnHand)} / {formatNumber(stats.totalAvailable)}</strong></div>
                </div>
                <div className="app-stat-card">
                    <span className="app-icon-tile"><FiLock /></span>
                    <div><span>Units reserved</span><strong>{formatNumber(stats.totalReserved)}</strong></div>
                </div>
                <div className="app-stat-card">
                    <span className="app-icon-tile is-danger"><FiAlertTriangle /></span>
                    <div><span>Low / out of stock records</span><strong>{formatNumber(stats.lowStockCount)} / {formatNumber(stats.outOfStockCount)}</strong></div>
                </div>
            </div>
            <p className="app-muted mb-3">
                Tracking {formatNumber(stats.trackedVariants)} variants across {formatNumber(stats.warehouses)} warehouses.
            </p>

            <div className="dashboard-actions mb-3">
                <Link className="dashboard-action" href="/inventory/stock">View all stock</Link>
                <Link className="dashboard-action" href="/inventory/adjustments">Create adjustment</Link>
                <Link className="dashboard-action" href="/inventory/counts">Start a stock count</Link>
                <Link className="dashboard-action" href="/inventory/transfers">Transfer between warehouses</Link>
            </div>

            <section className="mb-4">
                <div className="page-header-content mb-3">
                    <h2 className="h5 mb-1">Low stock alerts</h2>
                    <p className="mb-0">Products at or below their reorder threshold.</p>
                </div>
                <InventoryRecordsTable
                    rows={data.lowStockItems}
                    columns={lowStockColumns}
                    isLoading={isLoading}
                    error={error}
                    onRetry={() => void refresh()}
                    searchPlaceholder="Search low-stock products"
                    emptyText="No low-stock products right now."
                />
            </section>

            <section>
                <div className="page-header-content mb-3">
                    <h2 className="h5 mb-1">Recent stock movements</h2>
                    <p className="mb-0">The latest inventory transactions recorded by your team.</p>
                </div>
                <InventoryRecordsTable
                    rows={data.recentTransactions}
                    columns={movementColumns}
                    isLoading={isLoading}
                    error={error}
                    onRetry={() => void refresh()}
                    searchPlaceholder="Search recent movements"
                    emptyText="No stock movements recorded yet."
                />
            </section>
        </InventoryLayout>
    );
};

export default InventoryDashboard;
