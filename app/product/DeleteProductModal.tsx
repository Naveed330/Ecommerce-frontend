"use client";

import React, { useState } from "react";
import { Modal } from "react-bootstrap";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import { FiTrash2 } from "react-icons/fi";

import CommonButton from "@/components/commonButton/CommonButton";
import { removeProduct, type Products } from "../redux/slices/productSlice";
import type { AppDispatch, RootState } from "../redux/store";
import "../roles/deleteModalStyle.css";

interface DeleteProductModalProps {
    product: Products | null;
    show: boolean;
    onClose: () => void;
}

const DeleteProductModal = ({ product, show, onClose }: DeleteProductModalProps) => {
    const dispatch = useDispatch<AppDispatch>();
    const token = useSelector((state: RootState) => state.auth?.user?.token);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleClose = () => {
        if (loading) return;
        setError("");
        onClose();
    };

    const handleDelete = async () => {
        if (!product?._id) return;

        try {
            setLoading(true);
            setError("");

            await axios.delete(
                `${process.env.NEXT_PUBLIC_API_URL}/products/${product._id}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );

            dispatch(removeProduct(product._id));
            setLoading(false);
            onClose();
        } catch (err: unknown) {
            const message = axios.isAxiosError(err)
                ? err.response?.data?.message
                : undefined;
            setError(message || "Failed to delete product.");
            setLoading(false);
        }
    };

    return (
        <Modal
            show={show}
            onHide={handleClose}
            centered
            backdrop="static"
            keyboard={!loading}
            className="delete-role-modal"
        >
            <Modal.Header closeButton={!loading}>
                <Modal.Title>Delete Product</Modal.Title>
            </Modal.Header>

            <Modal.Body>
                <div className="delete-role-content">
                    <div className="delete-role-icon">
                        <FiTrash2 size={17} />
                    </div>

                    <div>
                        <h5>Are you sure?</h5>
                        <p>
                            You are about to delete
                            {product?.name ? ` "${product.name}"` : " this product"}
                            {" "}along with its variants.
                        </p>
                        <small>This action cannot be undone.</small>

                        {error && <div className="product-modal-error">{error}</div>}
                    </div>
                </div>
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
                    type="button"
                    className="delete-role-confirm-btn"
                    onClick={handleDelete}
                    disabled={loading}
                >
                    {loading ? "Deleting..." : "Delete Product"}
                </CommonButton>
            </Modal.Footer>
        </Modal>
    );
};

export default DeleteProductModal;
