
"use client";

import React, { useState } from "react";
import { Modal } from "react-bootstrap";
import axios from "axios";
import { useDispatch, useSelector } from "react-redux";

import type { AppDispatch, RootState } from "../redux/store";
import { getbrands } from "../redux/slices/brandsSlice";

interface DeleteBrandsModalProps {
    open: boolean;
    onClose: () => void;
    brandToDelete: string | null;
    setBrandToDelete: React.Dispatch<
        React.SetStateAction<string | null>
    >;
    brandName?: string;
}

const DeleteBrandsModal = ({
    open,
    onClose,
    brandToDelete,
    setBrandToDelete,
    brandName = "Brand",
}: DeleteBrandsModalProps) => {
    const dispatch = useDispatch<AppDispatch>();

    const token = useSelector(
        (state: RootState) => state.auth?.user?.token
    );

    const [isDeleting, setIsDeleting] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");

    const handleClose = () => {
        if (isDeleting) return;

        onClose();
        setBrandToDelete(null);
        setErrorMessage("");
    };

    const handleDelete = async () => {
        if (!brandToDelete) return;

        try {
            setIsDeleting(true);
            setErrorMessage("");

            await axios.delete(
                `${process.env.NEXT_PUBLIC_API_URL}/brands/${brandToDelete}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            // Refresh brands list
            await dispatch(getbrands());

            onClose();
            setBrandToDelete(null);

        } catch (error) {
            if (axios.isAxiosError(error)) {
                console.error(
                    "Delete brand error:",
                    error.response?.data || error.message
                );

                setErrorMessage(
                    error.response?.data?.message ||
                    "Unable to delete brand. Please try again."
                );
            } else {
                console.error("Delete brand error:", error);
                setErrorMessage("Something went wrong.");
            }
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <Modal
            show={open}
            onHide={handleClose}
            centered
            backdrop="static"
        >
            <Modal.Header
                closeButton
                style={{ border: "none" }}
            >
                <Modal.Title>
                   Delete Brand
                </Modal.Title>
            </Modal.Header>

            <Modal.Body>
                <p className="mb-2">
                    Are you sure you want to delete this brand{" "}
                </p>

                <p className="text-muted mb-0">
                    This action cannot be undone.
                </p>

                {errorMessage && (
                    <p className="text-danger mt-3 mb-0">
                        {errorMessage}
                    </p>
                )}
            </Modal.Body>

            <Modal.Footer style={{ border: "none" }}>
                <div className="d-flex gap-2">
                    <button
                        type="button"
                        className="role-btn role-btn-close"
                        onClick={handleClose}
                        disabled={isDeleting}
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        className="role-btn role-btn-create"
                        onClick={handleDelete}
                        disabled={isDeleting || !brandToDelete}
                    >
                        {isDeleting ? "Deleting..." : "Delete Brand"}
                    </button>
                </div>
            </Modal.Footer>
        </Modal>
    );
};

export default DeleteBrandsModal;
