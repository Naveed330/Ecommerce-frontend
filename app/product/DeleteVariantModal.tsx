"use client";

import React, { useState } from "react";
import { Modal } from "react-bootstrap";
import { useSelector } from "react-redux";
import axios from "axios";
import { FiTrash2 } from "react-icons/fi";

import CommonButton from "@/components/commonButton/CommonButton";
import type { RootState } from "../redux/store";
import "../roles/deleteModalStyle.css";

interface DeleteVariantModalProps {
    productId: string;
    variantId: string;
    variantName?: string;
    onClose: () => void;
    onDeleted: () => void;
}

const DeleteVariantModal = ({
    productId,
    variantId,
    variantName,
    onClose,
    onDeleted,
}: DeleteVariantModalProps) => {
    const token = useSelector((state: RootState) => state.auth.user?.token);

    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState("");

    const handleClose = () => {
        if (!deleting) onClose();
    };

    const handleDelete = async () => {
        try {
            setDeleting(true);
            setError("");

            await axios.delete(
                `${process.env.NEXT_PUBLIC_API_URL}/products/${productId}/variants/${variantId}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );

            setDeleting(false);
            onDeleted();
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : undefined;
            setError(message || "Failed to delete variant.");
            setDeleting(false);
        }
    };

    return (
        <Modal
            show
            onHide={handleClose}
            centered
            backdrop="static"
            keyboard={!deleting}
            className="delete-role-modal"
        >
            <Modal.Header closeButton={!deleting}>
                <Modal.Title>Delete Variant</Modal.Title>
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
                            {variantName ? ` "${variantName}"` : " this variant"}
                            {" "}and its stock records.
                        </p>
                        <small>This action cannot be undone.</small>

                        {error && (
                            <div className="variant-form-error" role="alert">
                                {error}
                            </div>
                        )}
                    </div>
                </div>
            </Modal.Body>

            <Modal.Footer>
                <CommonButton
                    type="button"
                    className="delete-role-cancel-btn"
                    onClick={handleClose}
                    disabled={deleting}
                >
                    Cancel
                </CommonButton>

                <CommonButton
                    type="button"
                    className="delete-role-confirm-btn"
                    onClick={handleDelete}
                    disabled={deleting}
                >
                    {deleting ? "Deleting..." : "Delete Variant"}
                </CommonButton>
            </Modal.Footer>
        </Modal>
    );
};

export default DeleteVariantModal;
