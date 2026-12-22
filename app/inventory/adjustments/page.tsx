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
import { formatDateTime, formatNumber, getVariantInfo, getWarehouseInfo, pick } from "../inventoryFormat";
import type { InventoryRecord } from "../../redux/slices/inventorySlice";

const itemCount = (row: InventoryRecord) => Array.isArray(row.items) ? row.items.length : 0;

const statusClass = (status: string) => {
    if (status === "POSTED") return "app-status is-active";
    if (status === "CANCELLED") return "app-status is-inactive";
    if (status === "APPROVED") return "app-chip is-gold";
    return "app-status";
};

const InventoryAdjustments = () => {
    const [showCreate, setShowCreate] = useState(false);
    const [selectedRecord, setSelectedRecord] = useState<InventoryRecord | null>(null);
    const balances = useInventoryList("balances");
    const adjustments = useInventoryResource("/inventory/adjustments", "adjustments");
    const { mutate, isSubmitting, error: actionError } = useInventoryMutation();

    const refresh = () => {
        void adjustments.refresh();
        void balances.refresh();
    };

    const handleCreate = async (payload: Record<string, unknown>) => {
        await mutate("/inventory/adjustments", "POST", payload);
        setShowCreate(false);
        await adjustments.refresh();
        await balances.refresh();
    };

    const handleAction = async (row: InventoryRecord, action: "approve" | "post" | "cancel") => {
        const id = String(row._id ?? row.id ?? "");
        if (!id) return;
        try {
            await mutate(`/inventory/adjustments/${id}/${action}`);
            await adjustments.refresh();
            if (action === "post") await balances.refresh();
        } catch {
            // The mutation hook exposes the API error in the page alert.
        }
    };

    const columns: InventoryColumn[] = [
        { key: "number", header: "Adjustment", render: (row) => <strong>{String(pick(row, "adjustmentNumber") || "-")}</strong> },
        { key: "warehouse", header: "Warehouse", render: (row) => getWarehouseInfo(row).name },
        {
            key: "items",
            header: "Products",
            render: (row) => {
                const items = Array.isArray(row.items) ? row.items as InventoryRecord[] : [];
                const first = items[0];
                const variant = first ? getVariantInfo(first) : null;
                return (
                    <div>
                        <span className="app-cell-title">{formatNumber(itemCount(row))} line{itemCount(row) === 1 ? "" : "s"}</span>
                        {variant && <span className="app-cell-sub">{variant.name}{variant.sku ? ` · ${variant.sku}` : ""}{items.length > 1 ? ` +${items.length - 1} more` : ""}</span>}
                    </div>
                );
            },
        },
        { key: "reason", header: "Reason", render: (row) => String(pick(row, "reason") || "-").replace(/[_-]+/g, " ") },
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
                if (status === "DRAFT" || status === "PENDING") {
                    return (
                        <div className="d-flex gap-2">
                            {detailsButton}
                            <button type="button" className="btn btn-sm btn-outline-dark" disabled={isSubmitting} onClick={() => void handleAction(row, "approve")}>Approve</button>
                            <button type="button" className="btn btn-sm btn-outline-danger" disabled={isSubmitting} onClick={() => void handleAction(row, "cancel")}>Cancel</button>
                        </div>
                    );
                }
                if (status === "APPROVED") {
                    return (
                        <div className="d-flex gap-2">
                            {detailsButton}
                            <button type="button" className="btn btn-sm btn-dark" disabled={isSubmitting} onClick={() => void handleAction(row, "post")}>Post stock</button>
                            <button type="button" className="btn btn-sm btn-outline-danger" disabled={isSubmitting} onClick={() => void handleAction(row, "cancel")}>Cancel</button>
                        </div>
                    );
                }
                return detailsButton;
            },
        },
    ];

    return (
        <InventoryLayout
            active="/inventory/adjustments"
            title="Stock Adjustments"
            description="Create auditable corrections for damage, loss, found stock or count variances."
            actions={
                <div className="d-flex gap-2">
                    <InventoryRefreshButton onClick={refresh} loading={adjustments.isLoading} />
                    <button type="button" className="Common_add_button" onClick={() => setShowCreate(true)}>
                        <FiPlus size={15} /> New adjustment
                    </button>
                </div>
            }
        >
            {actionError && <div className="app-alert is-error" role="alert">{actionError}</div>}
            <InventoryRecordsTable
                rows={adjustments.items}
                columns={columns}
                isLoading={adjustments.isLoading}
                error={adjustments.error}
                onRetry={refresh}
                searchPlaceholder="Search adjustment number or reason"
                emptyText="No stock adjustments yet."
            />
            <InventoryOperationModal
                mode="adjustment"
                show={showCreate}
                balances={balances.items}
                balancesError={balances.error}
                isSubmitting={isSubmitting}
                onHide={() => setShowCreate(false)}
                onSubmit={handleCreate}
            />
            {selectedRecord && (
                <InventoryRecordDetailsModal
                    kind="adjustment"
                    record={selectedRecord}
                    onHide={() => setSelectedRecord(null)}
                />
            )}
        </InventoryLayout>
    );
};

export default InventoryAdjustments;
