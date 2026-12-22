"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Button, Form, Modal, Table } from "react-bootstrap";
import { useDispatch, useSelector } from "react-redux";

import type { AppDispatch, RootState } from "../redux/store";
import { getwearhouse } from "../redux/slices/wearhouseSlice";
import type { InventoryRecord } from "../redux/slices/inventorySlice";
import { formatNumber, getVariantId, getVariantInfo, getWarehouseId, numberOf, pick } from "./inventoryFormat";

export type InventoryOperationMode = "adjustment" | "count" | "transfer";

interface DraftLine {
    balanceId: string;
    quantity: string;
}

interface InventoryOperationModalProps {
    mode: InventoryOperationMode;
    show: boolean;
    balances: InventoryRecord[];
    balancesError?: string | null;
    isSubmitting: boolean;
    onHide: () => void;
    onSubmit: (payload: Record<string, unknown>) => Promise<void>;
}

const quantityOf = (row: InventoryRecord, ...keys: string[]) =>
    numberOf(pick(row, ...keys)) ?? 0;

const makeReference = (prefix: string) =>
    `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

const InventoryOperationModal = ({
    mode,
    show,
    balances,
    balancesError,
    isSubmitting,
    onHide,
    onSubmit,
}: InventoryOperationModalProps) => {
    const dispatch = useDispatch<AppDispatch>();
    const token = useSelector((state: RootState) => state.auth.user?.token);
    const warehouses = useSelector((state: RootState) => state.wearhouse.wearhouse);
    const warehouseError = useSelector((state: RootState) => state.wearhouse.error);
    const [warehouse, setWarehouse] = useState("");
    const [destination, setDestination] = useState("");
    const [countType, setCountType] = useState<"PARTIAL" | "CYCLE">("PARTIAL");
    const [reason, setReason] = useState("");
    const [notes, setNotes] = useState("");
    const [lines, setLines] = useState<DraftLine[]>([]);
    const [formError, setFormError] = useState<string | null>(null);
    const isTransfer = mode === "transfer";

    useEffect(() => {
        if (token && warehouses.length === 0) void dispatch(getwearhouse());
    }, [dispatch, token, warehouses.length]);

    const resetForm = () => {
        setWarehouse("");
        setDestination("");
        setCountType("PARTIAL");
        setReason("");
        setNotes("");
        setLines([]);
        setFormError(null);
    };

    const handleHide = () => {
        resetForm();
        onHide();
    };

    const availableBalances = useMemo(
        () =>
            balances.filter((row) => {
                const rowWarehouse = getWarehouseId(row);
                if (rowWarehouse !== warehouse || !getVariantId(row)) return false;
                if (!isTransfer) return true;
                return quantityOf(row, "availableQuantity", "available") > 0;
            }),
        [balances, isTransfer, warehouse]
    );

    const addLine = () => {
        const existing = new Set(lines.map((line) => line.balanceId));
        const row = availableBalances.find((candidate) => {
            const id = String(candidate._id ?? candidate.id ?? "");
            return id && !existing.has(id);
        });
        if (!row) return;
        const balanceId = String(row._id ?? row.id);
        const defaultQuantity = mode === "adjustment"
            ? String(quantityOf(row, "quantity", "onHand", "onHandQuantity"))
            : "";
        setLines((current) => [...current, { balanceId, quantity: defaultQuantity }]);
    };

    const getBalance = (id: string) =>
        balances.find((row) => String(row._id ?? row.id ?? "") === id);

    const updateLine = (index: number, patch: Partial<DraftLine>) => {
        setLines((current) => current.map((line, lineIndex) =>
            lineIndex === index ? { ...line, ...patch } : line
        ));
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!warehouse || !lines.length) return;

        setFormError(null);
        try {
            const items = lines.map((line) => {
                const balance = getBalance(line.balanceId);
                const quantity = Number(line.quantity);
                if (!balance || !Number.isFinite(quantity) || quantity < 0) {
                    throw new Error("Every line needs a valid product and quantity.");
                }
                const systemQuantity = quantityOf(balance, "quantity", "onHand", "onHandQuantity");
                const variant = getVariantId(balance);
                if (!variant) throw new Error("A selected stock record has no product variant.");
                return { balance, quantity, systemQuantity, variant };
            });

            if (isTransfer) {
                if (!destination || destination === warehouse) {
                    throw new Error("Choose a different destination warehouse.");
                }
                if (items.some((item) => item.quantity <= 0 || item.quantity > quantityOf(item.balance, "availableQuantity", "available"))) {
                    throw new Error("Transfer quantities must be positive and within available stock.");
                }
                await onSubmit({
                    fromWarehouse: warehouse,
                    toWarehouse: destination,
                    items: items.map(({ quantity, variant }) => ({ variant, quantity })),
                    notes,
                });
                resetForm();
                return;
            }

            if (mode === "adjustment") {
                if (!reason.trim()) throw new Error("Choose an adjustment reason.");
                if (items.every((item) => item.quantity === item.systemQuantity)) {
                    throw new Error("Enter at least one quantity that differs from the current stock.");
                }
                const changedItems = items.filter((item) => item.quantity !== item.systemQuantity);
                await onSubmit({
                    adjustmentNumber: makeReference("ADJ"),
                    warehouse,
                    reason: reason.trim(),
                    notes,
                    items: changedItems.map(({ quantity, systemQuantity, variant }) => ({
                        variant,
                        systemQuantity,
                        adjustmentQuantity: quantity - systemQuantity,
                        finalQuantity: quantity,
                        reason: reason.trim(),
                        notes,
                    })),
                });
                resetForm();
                return;
            }

            await onSubmit({
                countNumber: makeReference("CNT"),
                warehouse,
                type: countType,
                notes,
                items: items.map(({ quantity, systemQuantity, variant }) => ({
                    variant,
                    systemQuantity,
                    countedQuantity: quantity,
                    differenceQuantity: quantity - systemQuantity,
                    notes,
                })),
            });
            resetForm();
        } catch (error: unknown) {
            setFormError(error instanceof Error ? error.message : "Unable to save this inventory operation.");
        }
    };

    const title = mode === "adjustment" ? "New stock adjustment" : mode === "count" ? "New stock count" : "Transfer stock";
    const quantityLabel = mode === "transfer" ? "Transfer quantity" : mode === "count" ? "Counted quantity" : "Final quantity";

    return (
        <Modal show={show} onHide={handleHide} size="lg" centered>
            <Form onSubmit={(event) => void handleSubmit(event)}>
                <Modal.Header closeButton>
                    <Modal.Title>{title}</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <div className="inventory-operation-fields">
                        <Form.Group>
                            <Form.Label>{isTransfer ? "From warehouse" : "Warehouse"}</Form.Label>
                            <Form.Select
                                required
                                value={warehouse}
                                onChange={(event) => {
                                    setWarehouse(event.target.value);
                                    setLines([]);
                                }}
                            >
                                <option value="">Select a warehouse</option>
                                {warehouses.filter((item) => item.status !== "DELETED").map((item) => (
                                    <option key={item._id} value={item._id}>{item.name}{item.code ? ` (${item.code})` : ""}</option>
                                ))}
                            </Form.Select>
                            {warehouseError && (
                                <div className="app-alert is-error mt-2 mb-0" role="alert">
                                    <span>{warehouseError}</span>
                                    <button type="button" className="inventory-clear-btn" onClick={() => void dispatch(getwearhouse())}>Retry</button>
                                </div>
                            )}
                            {!warehouseError && warehouses.filter((item) => item.status !== "DELETED").length === 0 && (
                                <Form.Text className="text-muted">
                                    No active warehouses are available. Create or activate a warehouse before managing stock.
                                </Form.Text>
                            )}
                        </Form.Group>

                        {isTransfer && (
                            <Form.Group>
                                <Form.Label>To warehouse</Form.Label>
                                <Form.Select required value={destination} onChange={(event) => setDestination(event.target.value)}>
                                    <option value="">Select a destination</option>
                                    {warehouses.filter((item) => item._id !== warehouse && item.status !== "DELETED").map((item) => (
                                        <option key={item._id} value={item._id}>{item.name}{item.code ? ` (${item.code})` : ""}</option>
                                    ))}
                                </Form.Select>
                            </Form.Group>
                        )}

                        {mode === "adjustment" && (
                            <Form.Group>
                                <Form.Label>Reason</Form.Label>
                                <Form.Select required value={reason} onChange={(event) => setReason(event.target.value)}>
                                    <option value="">Choose a reason</option>
                                    <option value="DAMAGE">Damage</option>
                                    <option value="LOSS">Loss</option>
                                    <option value="FOUND">Found stock</option>
                                    <option value="CORRECTION">Stock correction</option>
                                </Form.Select>
                            </Form.Group>
                        )}

                        {mode === "count" && (
                            <Form.Group>
                                <Form.Label>Count type</Form.Label>
                                <Form.Select value={countType} onChange={(event) => setCountType(event.target.value as "PARTIAL" | "CYCLE")}>
                                    <option value="PARTIAL">Partial count</option>
                                    <option value="CYCLE">Cycle count</option>
                                </Form.Select>
                            </Form.Group>
                        )}
                    </div>

                    <div className="inventory-operation-lines">
                        {balancesError && <div className="app-alert is-error mb-2" role="alert">{balancesError}</div>}
                        <div className="d-flex align-items-center justify-content-between mb-2">
                            <strong>Products</strong>
                            <Button type="button" variant="outline-dark" size="sm" onClick={addLine} disabled={!warehouse || lines.length >= availableBalances.length}>
                                Add product
                            </Button>
                        </div>
                        <div className="table-responsive">
                            <Table size="sm" className="align-middle">
                                <thead>
                                    <tr>
                                        <th>Variant</th>
                                        <th className="text-end">On hand</th>
                                        <th style={{ minWidth: 140 }}>{quantityLabel}</th>
                                        <th aria-label="Remove line" />
                                    </tr>
                                </thead>
                                <tbody>
                                    {lines.map((line, index) => {
                                        const balance = getBalance(line.balanceId);
                                        const variant = balance ? getVariantInfo(balance) : null;
                                        const selectedIds = new Set(lines.filter((_, lineIndex) => lineIndex !== index).map((item) => item.balanceId));
                                        const options = availableBalances.filter((item) => {
                                            const id = String(item._id ?? item.id ?? "");
                                            return id === line.balanceId || !selectedIds.has(id);
                                        });
                                        return (
                                            <tr key={line.balanceId}>
                                                <td>
                                                    <Form.Select
                                                        required
                                                        value={line.balanceId}
                                                        onChange={(event) => {
                                                            const nextId = event.target.value;
                                                            const nextBalance = getBalance(nextId);
                                                            updateLine(index, {
                                                                balanceId: nextId,
                                                                quantity: mode === "adjustment" && nextBalance
                                                                    ? String(quantityOf(nextBalance, "quantity", "onHand", "onHandQuantity"))
                                                                    : "",
                                                            });
                                                        }}
                                                    >
                                                        {options.map((item) => {
                                                            const itemId = String(item._id ?? item.id ?? "");
                                                            const info = getVariantInfo(item);
                                                            return (
                                                                <option key={itemId} value={itemId}>
                                                                    {info.name}{info.sku ? ` · ${info.sku}` : ""}
                                                                </option>
                                                            );
                                                        })}
                                                    </Form.Select>
                                                    {variant?.sku && <small className="text-muted">SKU {variant.sku}</small>}
                                                </td>
                                                <td className="text-end">
                                                    {formatNumber(balance ? quantityOf(balance, "quantity", "onHand", "onHandQuantity") : 0)}
                                                    {mode === "transfer" && balance && (
                                                        <small className="d-block text-muted">
                                                            {formatNumber(quantityOf(balance, "availableQuantity", "available"))} available
                                                        </small>
                                                    )}
                                                </td>
                                                <td>
                                                    <Form.Control
                                                        type="number"
                                                        min={mode === "transfer" ? 1 : 0}
                                                        max={mode === "transfer" && balance ? quantityOf(balance, "availableQuantity", "available") : undefined}
                                                        step="1"
                                                        required
                                                        value={line.quantity}
                                                        onChange={(event) => updateLine(index, { quantity: event.target.value })}
                                                    />
                                                </td>
                                                <td>
                                                    <Button type="button" variant="link" className="text-danger p-1" onClick={() => setLines((current) => current.filter((_, lineIndex) => lineIndex !== index))}>
                                                        Remove
                                                    </Button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {lines.length === 0 && (
                                        <tr>
                                            <td colSpan={4} className="text-center text-muted py-4">
                                                {!warehouse
                                                    ? "Select a warehouse, then add stock lines."
                                                    : availableBalances.length === 0
                                                        ? "No stock balances are available in this warehouse."
                                                        : "Add products to this operation."}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </Table>
                        </div>
                    </div>

                    <Form.Group className="mt-3">
                        <Form.Label>Notes</Form.Label>
                        <Form.Control as="textarea" rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
                    </Form.Group>
                    {formError && <div className="app-alert is-error mt-3 mb-0" role="alert">{formError}</div>}
                </Modal.Body>
                <Modal.Footer>
                    <Button type="button" variant="light" onClick={handleHide}>Cancel</Button>
                    <Button type="submit" variant="dark" disabled={isSubmitting || !warehouse || lines.length === 0}>
                        {isSubmitting ? "Saving..." : mode === "transfer" ? "Transfer stock" : "Create draft"}
                    </Button>
                </Modal.Footer>
            </Form>
        </Modal>
    );
};

export default InventoryOperationModal;
