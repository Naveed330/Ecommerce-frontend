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
import { formatDateTime, formatNumber, getVariantInfo, pick, textOf } from "../inventoryFormat";
import type { InventoryRecord } from "../../redux/slices/inventorySlice";

const itemsOf = (row: InventoryRecord): InventoryRecord[] =>
    Array.isArray(row.items) ? row.items as InventoryRecord[] : [];

const InventoryTransfers = () => {
    const [showCreate, setShowCreate] = useState(false);
    const [selectedRecord, setSelectedRecord] = useState<InventoryRecord | null>(null);
    const balances = useInventoryList("balances");
    const transfers = useInventoryResource("/inventory/transfers", "transfers");
    const { mutate, isSubmitting, error: actionError } = useInventoryMutation();

    const refresh = () => {
        void transfers.refresh();
        void balances.refresh();
    };

    const handleCreate = async (payload: Record<string, unknown>) => {
        await mutate("/inventory/transfers", "POST", payload);
        setShowCreate(false);
        await transfers.refresh();
        await balances.refresh();
    };

    const columns: InventoryColumn[] = [
        { key: "number", header: "Transfer", render: (row) => <strong>{String(pick(row, "transferNumber") || "-")}</strong> },
        {
            key: "route",
            header: "Warehouse route",
            render: (row) => (
                <div>
                    <span className="app-cell-title">{textOf(pick(row, "fromWarehouse")) || "-"}</span>
                    <span className="app-cell-sub">to {textOf(pick(row, "toWarehouse")) || "-"}</span>
                </div>
            ),
        },
        {
            key: "items",
            header: "Products",
            render: (row) => {
                const items = itemsOf(row);
                const first = items[0] ? getVariantInfo(items[0]) : null;
                const totalUnits = items.reduce((total, item) => total + (Number(pick(item, "quantity")) || 0), 0);
                return (
                    <div>
                        <span className="app-cell-title">{formatNumber(items.length)} line{items.length === 1 ? "" : "s"} · {formatNumber(totalUnits)} units</span>
                        {first && <span className="app-cell-sub">{first.name}{first.sku ? ` · ${first.sku}` : ""}{items.length > 1 ? ` +${items.length - 1} more` : ""}</span>}
                    </div>
                );
            },
        },
        {
            key: "status",
            header: "Status",
            render: (row) => {
                const status = String(pick(row, "status") || "PENDING");
                return <span className={status === "COMPLETED" ? "app-status is-active" : "app-chip is-gold"}>{status.replace(/_/g, " ")}</span>;
            },
        },
        { key: "date", header: "Created", render: (row) => formatDateTime(pick(row, "createdAt", "requestedAt")) },
        {
            key: "actions",
            header: "Details",
            render: (row) => (
                <button type="button" className="btn btn-sm btn-link" onClick={() => setSelectedRecord(row)}>View details</button>
            ),
        },
    ];

    return (
        <InventoryLayout
            active="/inventory/transfers"
            title="Stock Transfers"
            description="Move available stock between warehouses. Transfers are posted immediately and recorded in the stock ledger."
            actions={
                <div className="d-flex gap-2">
                    <InventoryRefreshButton onClick={refresh} loading={transfers.isLoading} />
                    <button type="button" className="Common_add_button" onClick={() => setShowCreate(true)}>
                        <FiPlus size={15} /> New transfer
                    </button>
                </div>
            }
        >
            {actionError && <div className="app-alert is-error" role="alert">{actionError}</div>}
            <InventoryRecordsTable
                rows={transfers.items}
                columns={columns}
                isLoading={transfers.isLoading}
                error={transfers.error}
                onRetry={refresh}
                searchPlaceholder="Search transfer number or warehouse"
                emptyText="No stock transfers yet."
            />
            <InventoryOperationModal
                mode="transfer"
                show={showCreate}
                balances={balances.items}
                balancesError={balances.error}
                isSubmitting={isSubmitting}
                onHide={() => setShowCreate(false)}
                onSubmit={handleCreate}
            />
            {selectedRecord && (
                <InventoryRecordDetailsModal
                    kind="transfer"
                    record={selectedRecord}
                    onHide={() => setSelectedRecord(null)}
                />
            )}
        </InventoryLayout>
    );
};

export default InventoryTransfers;
