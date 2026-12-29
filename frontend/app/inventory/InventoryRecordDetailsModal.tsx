"use client";

import { Modal, Table } from "react-bootstrap";

import type { InventoryRecord } from "../redux/slices/inventorySlice";
import { formatDateTime, formatNumber, getVariantInfo, getWarehouseInfo, numberOf, personOf, pick, textOf } from "./inventoryFormat";

export type InventoryRecordKind = "adjustment" | "count" | "transfer";

interface InventoryRecordDetailsModalProps {
    kind: InventoryRecordKind;
    record: InventoryRecord;
    onHide: () => void;
}

const itemsOf = (record: InventoryRecord): InventoryRecord[] =>
    Array.isArray(record.items) ? record.items as InventoryRecord[] : [];

const InventoryRecordDetailsModal = ({ kind, record, onHide }: InventoryRecordDetailsModalProps) => {
    const items = itemsOf(record);
    const title = kind === "adjustment"
        ? String(pick(record, "adjustmentNumber") || "Adjustment details")
        : kind === "count"
            ? String(pick(record, "countNumber") || "Stock count details")
            : String(pick(record, "transferNumber") || "Transfer details");
    const warehouse = getWarehouseInfo(record).name;
    const status = String(pick(record, "status") || "-");
    const actor = kind === "adjustment"
        ? personOf(pick(record, "createdBy"))
        : kind === "count"
            ? personOf(pick(record, "startedBy"))
            : personOf(pick(record, "requestedBy"));
    const lines = kind === "adjustment"
        ? [
            { key: "systemQuantity", label: "System qty" },
            { key: "adjustmentQuantity", label: "Change" },
            { key: "finalQuantity", label: "Final qty" },
        ]
        : kind === "count"
            ? [
                { key: "systemQuantity", label: "System qty" },
                { key: "countedQuantity", label: "Counted qty" },
                { key: "differenceQuantity", label: "Variance" },
            ]
            : [{ key: "quantity", label: "Transfer qty" }];

    return (
        <Modal show onHide={onHide} size="lg" centered>
            <Modal.Header closeButton>
                <Modal.Title>{title}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <div className="inventory-operation-fields mb-3">
                    <div><small className="text-muted">Status</small><strong className="d-block">{status.replace(/_/g, " ")}</strong></div>
                    {kind === "transfer" ? (
                        <>
                            <div><small className="text-muted">From warehouse</small><strong className="d-block">{textOf(pick(record, "fromWarehouse")) || "-"}</strong></div>
                            <div><small className="text-muted">To warehouse</small><strong className="d-block">{textOf(pick(record, "toWarehouse")) || "-"}</strong></div>
                        </>
                    ) : (
                        <div><small className="text-muted">Warehouse</small><strong className="d-block">{warehouse}</strong></div>
                    )}
                    {kind === "count" && <div><small className="text-muted">Count type</small><strong className="d-block">{String(pick(record, "type") || "-")}</strong></div>}
                    {kind === "adjustment" && <div><small className="text-muted">Reason</small><strong className="d-block">{String(pick(record, "reason") || "-").replace(/[_-]+/g, " ")}</strong></div>}
                    <div><small className="text-muted">Created</small><strong className="d-block">{formatDateTime(pick(record, "createdAt"))}</strong></div>
                    {actor && <div><small className="text-muted">Created by</small><strong className="d-block">{actor}</strong></div>}
                </div>

                <div className="table-responsive">
                    <Table hover className="align-middle mb-0">
                        <thead>
                            <tr>
                                <th>Product / variant</th>
                                {lines.map((line) => <th key={line.key} className="text-end">{line.label}</th>)}
                                {kind === "adjustment" && <th>Line reason</th>}
                                {kind !== "transfer" && <th>Notes</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((item, index) => {
                                const variant = getVariantInfo(item);
                                return (
                                    <tr key={`${variant.sku}-${index}`}>
                                        <td>
                                            <strong className="d-block">{variant.name}</strong>
                                            {variant.sku && <small className="text-muted">SKU {variant.sku}</small>}
                                        </td>
                                        {lines.map((line) => {
                                            const value = numberOf(pick(item, line.key));
                                            return (
                                                <td key={line.key} className="text-end">
                                                    {line.key === "adjustmentQuantity" || line.key === "differenceQuantity"
                                                        ? `${value !== undefined && value > 0 ? "+" : ""}${formatNumber(value)}`
                                                        : formatNumber(value)}
                                                </td>
                                            );
                                        })}
                                        {kind === "adjustment" && <td>{String(pick(item, "reason") || "-").replace(/[_-]+/g, " ")}</td>}
                                        {kind !== "transfer" && <td>{String(pick(item, "notes") || "-")}</td>}
                                    </tr>
                                );
                            })}
                            {items.length === 0 && (
                                <tr>
                                    <td colSpan={1 + lines.length + (kind === "adjustment" ? 1 : 0) + (kind !== "transfer" ? 1 : 0)} className="text-center text-muted">
                                        No product lines are attached.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </Table>
                </div>

                {pick(record, "notes") && <p className="mt-3 mb-0"><strong>Notes:</strong> {String(pick(record, "notes"))}</p>}
                {(pick(record, "approvedBy") || pick(record, "postedBy") || pick(record, "completedBy")) && (
                    <div className="inventory-operation-fields mt-3">
                        {pick(record, "approvedBy") && <div><small className="text-muted">Approved by</small><strong className="d-block">{personOf(pick(record, "approvedBy"))}</strong></div>}
                        {pick(record, "postedBy") && <div><small className="text-muted">Posted by</small><strong className="d-block">{personOf(pick(record, "postedBy"))}</strong></div>}
                        {pick(record, "completedBy") && <div><small className="text-muted">Completed by</small><strong className="d-block">{personOf(pick(record, "completedBy"))}</strong></div>}
                    </div>
                )}
            </Modal.Body>
        </Modal>
    );
};

export default InventoryRecordDetailsModal;
