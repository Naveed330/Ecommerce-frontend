"use client";

import React, { useEffect, useState } from "react";
import VariantPricing from "./VariantPricing";
import { calculatePrice, priceDraft, saleSchedule, type PriceDraft, type SavedPrice } from "./pricing";
import { Form, Modal } from "react-bootstrap";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";

import CommonButton from "@/components/commonButton/CommonButton";
import CollectionPicker from "./collections/CollectionPicker";
import { updateProduct, type Products } from "../redux/slices/productSlice";
import type { AppDispatch, RootState } from "../redux/store";
import "../roles/deleteModalStyle.css";

interface EditProductModalProps {
    product: Products;
    onClose: () => void;
}

// Mounted only while editing, so initial state comes straight from the product.
const EditProductModal = ({ product, onClose }: EditProductModalProps) => {
    const dispatch = useDispatch<AppDispatch>();
    const token = useSelector((state: RootState) => state.auth?.user?.token);

    const [name, setName] = useState(product.name || "");
    const [shortDescription, setShortDescription] = useState(product.shortDescription || "");
    const [description, setDescription] = useState(product.description || "");
    const [status, setStatus] = useState(product.status || "ACTIVE");
    const [freeDelivery, setFreeDelivery] = useState(product.freeDelivery === true);
    const [isFeatured, setIsFeatured] = useState(Boolean(product.isFeatured));
    const [collectionIds, setCollectionIds] = useState<string[]>(
        (product.collections ?? []).map((collection) => collection._id).filter(Boolean)
    );

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [variants, setVariants] = useState<(SavedPrice & { _id: string; name: string; sku: string })[] | null>(null);
    const [pricing, setPricing] = useState<Record<string, PriceDraft>>({});
    const [priceError, setPriceError] = useState(false);

    useEffect(() => {
        if (!token) return;
        const controller = new AbortController();
        axios.get(`${process.env.NEXT_PUBLIC_API_URL}/products/${product._id}`, {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
        }).then(({ data }) => setVariants(data.variants ?? []))
          .catch(() => { if (!controller.signal.aborted) setPriceError(true); });
        return () => controller.abort();
    }, [product._id, token]);

    const handleClose = () => {
        if (!loading) onClose();
    };

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();

        const trimmedName = name.trim();
        if (!trimmedName) {
            setError("Product name is required.");
            return;
        }

        const changes = [];
        for (const [_id, draft] of Object.entries(pricing)) {
            const price = calculatePrice(draft);
            if (!price) {
                setError("Check the regular price and discount for each variant.");
                return;
            }
            changes.push({ _id, regularPrice: price.regularPrice, discountPercentage: price.discountPercentage, ...saleSchedule(draft) });
        }
        const payload = {
            name: trimmedName,
            shortDescription: shortDescription.trim(),
            description: description.trim(),
            status,
            isFeatured,
            freeDelivery,
            collections: collectionIds,
        };

        try {
            setLoading(true);
            setError("");

            const response = await axios.put(
                `${process.env.NEXT_PUBLIC_API_URL}/products/${product._id}`,
                changes.length ? { ...payload, variants: changes } : payload,
                { headers: { Authorization: `Bearer ${token}` } }
            );

            const updated = response.data?.product ?? {};
            // Keep populated brand/categories from the list if the API returns only ids.
            dispatch(
                updateProduct({
                    ...payload,
                    ...updated,
                    brand: product.brand,
                    categories: product.categories,
                    collections: Array.isArray(updated.collections) ? updated.collections : product.collections,
                    _id: product._id,
                })
            );

            setLoading(false);
            onClose();
        } catch (err: unknown) {
            const message = axios.isAxiosError(err)
                ? err.response?.data?.message
                : undefined;
            setError(message || "Failed to update product.");
            setLoading(false);
        }
    };

    return (
        <Modal
            show
            onHide={handleClose}
            centered
            backdrop="static"
            keyboard={!loading}
            className="delete-role-modal product-edit-modal"
        >
            <Form onSubmit={handleSubmit} noValidate>
                <Modal.Header closeButton={!loading}>
                    <Modal.Title>Edit Product</Modal.Title>
                </Modal.Header>

                <Modal.Body>
                    <Form.Group className="mb-3" controlId="editProductName">
                        <Form.Label>Product Name</Form.Label>
                        <Form.Control
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Enter product name"
                            maxLength={150}
                            disabled={loading}
                            autoFocus
                        />
                    </Form.Group>

                    <Form.Group className="mb-3" controlId="editProductShortDescription">
                        <Form.Label>Short Description</Form.Label>
                        <Form.Control
                            value={shortDescription}
                            onChange={(e) => setShortDescription(e.target.value)}
                            placeholder="One-line summary"
                            maxLength={255}
                            disabled={loading}
                        />
                    </Form.Group>

                    <Form.Group className="mb-3" controlId="editProductDescription">
                        <Form.Label>Description</Form.Label>
                        <Form.Control
                            as="textarea"
                            rows={4}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Full product description"
                            disabled={loading}
                        />
                    </Form.Group>

                    <div className="product-edit-row">
                        <Form.Group controlId="editProductStatus">
                            <Form.Label>Status</Form.Label>
                            <Form.Select
                                value={status}
                                onChange={(e) => setStatus(e.target.value)}
                                disabled={loading}
                            >
                                <option value="ACTIVE">Active</option>
                                <option value="INACTIVE">Inactive</option>
                            </Form.Select>
                        </Form.Group>

                        <Form.Check
                            type="switch"
                            id="editProductFeatured"
                            label="Featured product"
                            checked={isFeatured}
                            onChange={(e) => setIsFeatured(e.target.checked)}
                            disabled={loading}
                            className="product-edit-switch"
                        />
                    </div>

                    <Form.Group className="mt-3">
                        <Form.Check
                            id="editProductFreeDelivery"
                            label="Free delivery"
                            checked={freeDelivery}
                            onChange={(event) => setFreeDelivery(event.target.checked)}
                            disabled={loading}
                            className="mb-3"
                        />
                        <Form.Label>Collections</Form.Label>
                        <CollectionPicker value={collectionIds} onChange={setCollectionIds} disabled={loading} />
                    </Form.Group>

                    <div className="mt-3">
                        {priceError ? <p role="alert">Could not load variant prices. Other details can still be saved.</p>
                            : !variants && <p role="status">Loading prices…</p>}
                        {variants?.map((variant) => (
                            <fieldset key={variant._id} className="border rounded-3 p-3 mb-2">
                                <legend className="float-none w-auto px-1 fs-6">{variant.name || variant.sku}</legend>
                                <VariantPricing
                                    disabled={loading}
                                    value={pricing[variant._id] ?? priceDraft(variant)}
                                    onChange={(next) => setPricing((current) => ({ ...current, [variant._id]: next }))}
                                />
                            </fieldset>
                        ))}
                    </div>
                    {error && <div className="product-modal-error">{error}</div>}
                </Modal.Body>

                <Modal.Footer>
                    <CommonButton
                        type="button"
                        className="delete-role-cancel-btn"
                        onClick={handleClose}
                        disabled={loading}
                    >
                        Cancel
                    </CommonButton>

                    <CommonButton
                        type="submit"
                        className="product-save-btn"
                        disabled={loading}
                    >
                        {loading ? "Saving..." : "Save Changes"}
                    </CommonButton>
                </Modal.Footer>
            </Form>
        </Modal>
    );
};

export default EditProductModal;
