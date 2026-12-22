import { useId } from "react";
import { Col, Form, Row } from "react-bootstrap";
import { calculatePrice, localDateTime, type PriceDraft } from "./pricing";
import Link from "next/link";

interface Props {
    value: PriceDraft;
    onChange: (next: PriceDraft) => void;
    disabled?: boolean;
}

export default function VariantPricing({ value, onChange, disabled }: Props) {
    const id = useId();
    const price = calculatePrice(value);
    const endTime = value.saleStartsAt && Number.isInteger(Number(value.saleDays)) && Number(value.saleDays) > 0
        ? new Date(new Date(value.saleStartsAt).getTime() + Number(value.saleDays) * 86400000) : null;
    return (
        <Row className="g-2 align-items-end">
            <Col xs={6} md={4}>
                <Form.Group controlId={id + "-regular"}>
                    <Form.Label>Regular price (AED)</Form.Label>
                    <Form.Control type="number" min={0} step="0.01" required disabled={disabled}
                        placeholder="0.00" value={value.regular}
                        onChange={(event) => onChange({ ...value, regular: event.target.value })} />
                </Form.Group>
            </Col>
            <Col xs={6} md={4}>
                <Form.Group controlId={id + "-discount"}>
                    <Form.Label>Discount (%)</Form.Label>
                    <Form.Control type="number" min={0} max={100} step="0.01" disabled={disabled}
                        placeholder="0" value={value.discount}
                        onChange={(event) => {
                            const discount = event.target.value;
                            const newSale = Number(value.discount) <= 0 && Number(discount) > 0;
                            onChange({ ...value, discount, ...(newSale ? {
                                saleDays: value.saleDays || "7",
                                saleStartsAt: value.saleStartsAt || localDateTime(),
                            } : {}) });
                        }} />
                </Form.Group>
            </Col>
            <Col xs={12} md={4}>
                <Form.Label htmlFor={id + "-selling"}>Selling price (AED)</Form.Label>
                <output id={id + "-selling"} className="form-control bg-light fw-semibold" aria-live="polite">
                    {price ? price.sellingPrice.toFixed(2) : "—"}
                    {price && price.regularPrice > price.sellingPrice && (
                        <s className="ms-2 small text-secondary fw-normal user-select-none">{price.regularPrice.toFixed(2)}</s>
                    )}
                </output>
            </Col>
            {!price && (value.regular || value.discount) && (
                <Col xs={12} className="small text-danger">Check the price, discount, sale start and duration.</Col>
            )}
            {Number(value.discount) > 0 && (
                <>
                    <Col xs={12} md={7}>
                        <Form.Group controlId={id + "-sale-start"}>
                            <Form.Label>Sale starts</Form.Label>
                            <Form.Control type="datetime-local" disabled={disabled || !value.saleDays} value={value.saleStartsAt ?? ""}
                                onChange={(event) => onChange({ ...value, saleStartsAt: event.target.value })} />
                        </Form.Group>
                    </Col>
                    <Col xs={12} md={5}>
                        <Form.Group controlId={id + "-sale-days"}>
                            <Form.Label>Sale duration (days)</Form.Label>
                            <Form.Control type="number" min={1} max={3650} step={1} disabled={disabled} placeholder="No expiry"
                                value={value.saleDays ?? ""} onChange={(event) => onChange({ ...value, saleDays: event.target.value,
                                    saleStartsAt: value.saleStartsAt || (event.target.value ? localDateTime() : "") })} />
                        </Form.Group>
                    </Col>
                    <Col xs={12} className="small text-secondary">
                        {endTime && Number.isFinite(endTime.getTime()) && <div>Sale ends {endTime.toLocaleString()}</div>}
                        Clear the duration for a discount with no expiry. <Link href="/website/landing-page" target="_blank" rel="noreferrer">Manage sale banner</Link>
                    </Col>
                </>
            )}
        </Row>
    );
}
