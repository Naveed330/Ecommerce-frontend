"use client";

import { useState } from "react";
import { FiPlus } from "react-icons/fi";

import InventoryLayout from "../InventoryLayout";
import InventoryRecordsTable, { type InventoryColumn } from "../InventoryRecordsTable";
import InventoryOperationModal from "../InventoryOperationModal";
import InventoryRecordDetailsModal from "../InventoryRecordDetailsModal";
import InventoryRefreshButton from "../InventoryRefreshButton";
import useInventoryList from "../useInventoryList";
import useInventoryResource from "../useInventoryResource";
import useInventoryMutation from "../useInventoryMutation";
import { formatDateTime, formatNumber, getVariantInfo, getWarehouseInfo, numberOf, pick } from "../inventoryFormat";
import type { InventoryRecord } from "../../redux/slices/inventorySlice";

const itemsOf = (row: InventoryRecord): InventoryRecord[] =>
    Array.isArray(row.items) ? row.items as InventoryRecord[] : [];

const statusClass = (status: string) => {
    if (status === "POSTED") return "app-status is-active";
    if (status === "CANCELLED") return "app-status is-inactive";
    if (status === "APPROVED" || status === "IN_PROGRESS") return "app-chip is-gold";
    return "app-status";
};

const InventoryCounts = () => {
    const [showCreate, setShowCreate] = useState(false);
    const [selectedRecord, setSelectedRecord] = useState<InventoryRecord | null>(null);
    const balances = useInventoryList("balances");
    const counts = useInventoryResource("/inventory/counts", "counts");
    const { mutate, isSubmitting, error: actionError } = useInventoryMutation();

    const refresh = () => {
        void counts.refresh();
        void balances.refresh();
    };

    const handleCreate = async (payload: Record<string, unknown>) => {
        await mutate("/inventory/counts", "POST", payload);
        setShowCreate(false);
        await counts.refresh();
    };

    const handleAction = async (
        row: InventoryRecord,
        action: "start" | "complete" | "approve" | "post" | "cancel"
    ) => {
        const id = String(row._id ?? row.id ?? "");
        if (!id) return;
        try {
            await mutate(`/inventory/counts/${id}/${action}`);
            await counts.refresh();
            if (action === "post") await balances.refresh();
        } catch {
            // The mutation hook exposes the API error in the page alert.
        }
    };

    const columns: InventoryColumn[] = [
        { key: "number", header: "Count", render: (row) => <strong>{String(pick(row, "countNumber") || "-")}</strong> },
        { key: "warehouse", header: "Warehouse", render: (row) => getWarehouseInfo(row).name },
        {
            key: "items",
            header: "Products / variance",
            render: (row) => {
                const items = itemsOf(row);
                const difference = items.reduce((total, item) => total + (numberOf(pick(item, "differenceQuantity")) ?? 0), 0);
                const variant = items[0] ? getVariantInfo(items[0]) : null;
                return (
                    <div>
                        <span className="app-cell-title">{formatNumber(items.length)} line{items.length === 1 ? "" : "s"} · variance {difference > 0 ? "+" : ""}{formatNumber(difference)}</span>
                        {variant && <span className="app-cell-sub">{variant.name}{variant.sku ? ` · ${variant.sku}` : ""}{items.length > 1 ? ` +${items.length - 1} more` : ""}</span>}
                    </div>
                );
            },
        },
        { key: "type", header: "Type", render: (row) => String(pick(row, "type") || "FULL") },
        {
            key: "status",
            header: "Status",
            render: (row) => {
                const status = String(pick(row, "status") || "DRAFT");
                return <span className={statusClass(status)}>{status.replace(/_/g, " ")}</span>;
            },
        },
        { key: "date", header: "Created", render: (row) => formatDateTime(pick(row, "createdAt")) },
        {
            key: "actions",
            header: "Actions",
            render: (row) => {
                const status = String(pick(row, "status") || "");
                const detailsButton = (
                    <button type="button" className="btn btn-sm btn-link" onClick={() => setSelectedRecord(row)}>Details</button>
                );
                if (status === "DRAFT") {
                    return (
                        <div className="d-flex gap-2">
                            {detailsButton}
                            <button type="button" className="btn btn-sm btn-outline-dark" disabled={isSubmitting} onClick={() => void handleAction(row, "start")}>Start count</button>
                            <button type="button" className="btn btn-sm btn-outline-danger" disabled={isSubmitting} onClick={() => void handleAction(row, "cancel")}>Cancel</button>
                        </div>
                    );
                }
                if (status === "IN_PROGRESS") {
                    return <div className="d-flex gap-2">{detailsButton}<button type="button" className="btn btn-sm btn-dark" disabled={isSubmitting} onClick={() => void handleAction(row, "complete")}>Complete count</button></div>;
                }
                if (status === "COMPLETED") {
                    return <div className="d-flex gap-2">{detailsButton}<button type="button" className="btn btn-sm btn-outline-dark" disabled={isSubmitting} onClick={() => void handleAction(row, "approve")}>Approve</button></div>;
                }
                if (status === "APPROVED") {
                    return <div className="d-flex gap-2">{detailsButton}<button type="button" className="btn btn-sm btn-dark" disabled={isSubmitting} onClick={() => void handleAction(row, "post")}>Post variance</button></div>;
                }
                return detailsButton;
            },
        },
    ];

    return (
        <InventoryLayout
            active="/inventory/counts"
            title="Stock Counts"
            description="Record physical counts, review variances and post approved stock corrections."
            actions={
                <div className="d-flex gap-2">
                    <InventoryRefreshButton onClick={refresh} loading={counts.isLoading} />
                    <button type="button" className="Common_add_button" onClick={() => setShowCreate(true)}>
                        <FiPlus size={15} /> New count
                    </button>
                </div>
            }
        >
            {actionError && <div className="app-alert is-error" role="alert">{actionError}</div>}
            <InventoryRecordsTable
                rows={counts.items}
                columns={columns}
                isLoading={counts.isLoading}
                error={counts.error}
                onRetry={refresh}
                searchPlaceholder="Search count number or warehouse"
                emptyText="No stock counts yet."
            />
            <InventoryOperationModal
                mode="count"
                show={showCreate}
                balances={balances.items}
                balancesError={balances.error}
                isSubmitting={isSubmitting}
                onHide={() => setShowCreate(false)}
                onSubmit={handleCreate}
            />
            {selectedRecord && (
                <InventoryRecordDetailsModal
                    kind="count"
                    record={selectedRecord}
                    onHide={() => setSelectedRecord(null)}
                />
            )}
        </InventoryLayout>
    );
};

export default InventoryCounts;
