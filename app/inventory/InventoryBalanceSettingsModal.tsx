"use client";

import { useState, type FormEvent } from "react";
import { Button, Form, Modal } from "react-bootstrap";

import type { InventoryRecord } from "../redux/slices/inventorySlice";
import { getVariantInfo, getWarehouseInfo, numberOf, pick } from "./inventoryFormat";

interface InventoryBalanceSettingsModalProps {
    balance: InventoryRecord;
    isSubmitting: boolean;
    onHide: () => void;
    onSubmit: (payload: Record<string, number>) => Promise<void>;
}

const InventoryBalanceSettingsModal = ({
    balance,
    isSubmitting,
    onHide,
    onSubmit,
}: InventoryBalanceSettingsModalProps) => {
    const [reorderLevel, setReorderLevel] = useState(String(numberOf(pick(balance, "reorderLevel")) ?? 0));
    const [lowStockThreshold, setLowStockThreshold] = useState(String(numberOf(pick(balance, "lowStockThreshold")) ?? 0));
    const [safetyStock, setSafetyStock] = useState(String(numberOf(pick(balance, "safetyStock")) ?? 0));
    const [error, setError] = useState<string | null>(null);
    const variant = getVariantInfo(balance);
    const warehouse = getWarehouseInfo(balance);

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const values = [reorderLevel, lowStockThreshold, safetyStock].map(Number);
        if (values.some((value) => !Number.isFinite(value) || value < 0)) {
            setError("Enter non-negative values for all stock thresholds.");
            return;
        }

        setError(null);
        try {
            await onSubmit({
                reorderLevel: values[0],
                lowStockThreshold: values[1],
                safetyStock: values[2],
            });
        } catch (requestError: unknown) {
            setError(requestError instanceof Error ? requestError.message : "Unable to update stock thresholds.");
        }
    };

    return (
        <Modal show onHide={onHide} centered>
            <Form onSubmit={(event) => void handleSubmit(event)}>
                <Modal.Header closeButton>
                    <Modal.Title>Stock thresholds</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <p className="mb-3">
                        <strong>{variant.name}</strong>
                        {variant.sku && <span className="text-muted"> · SKU {variant.sku}</span>}
                        <span className="d-block text-muted">{warehouse.name}</span>
                    </p>
                    <Form.Group className="mb-3">
                        <Form.Label>Reorder level</Form.Label>
                        <Form.Control type="number" min="0" step="1" required value={reorderLevel} onChange={(event) => setReorderLevel(event.target.value)} />
                        <Form.Text className="text-muted">Alert when available stock reaches this quantity.</Form.Text>
                    </Form.Group>
                    <Form.Group className="mb-3">
                        <Form.Label>Low-stock threshold</Form.Label>
                        <Form.Control type="number" min="0" step="1" required value={lowStockThreshold} onChange={(event) => setLowStockThreshold(event.target.value)} />
                    </Form.Group>
                    <Form.Group>
                        <Form.Label>Safety stock</Form.Label>
                        <Form.Control type="number" min="0" step="1" required value={safetyStock} onChange={(event) => setSafetyStock(event.target.value)} />
                    </Form.Group>
                    {error && <div className="app-alert is-error mt-3 mb-0" role="alert">{error}</div>}
                </Modal.Body>
                <Modal.Footer>
                    <Button type="button" variant="light" onClick={onHide}>Cancel</Button>
                    <Button type="submit" variant="dark" disabled={isSubmitting}>
                        {isSubmitting ? "Saving..." : "Save thresholds"}
                    </Button>
                </Modal.Footer>
            </Form>
        </Modal>
    );
};

export default InventoryBalanceSettingsModal;
