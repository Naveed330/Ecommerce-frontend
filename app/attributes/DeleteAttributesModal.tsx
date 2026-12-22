"use client";

import React, { useState } from "react";
import axios from "axios";
import { Modal, Alert } from "react-bootstrap";
import { useSelector } from "react-redux";
import type { RootState } from "@/app/redux/store";
import CommonButton from "@/components/commonButton/CommonButton";

interface DeleteAttributesModalProps {
  open: boolean;
  onClose: () => void;
  attributeId: string | null;
  onSuccess?: () => void;
}

const DeleteAttributesModal = ({
  open,
  onClose,
  attributeId,
  onSuccess,
}: DeleteAttributesModalProps) => {
  const token = useSelector((state: RootState) => state.auth?.user?.token);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleDelete = async () => {
    if (!attributeId) {
      setError("Attribute ID is missing.");
      return;
    }

    if (!token) {
      setError("Authentication token not found. Please login again.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      await axios.delete(
        `${process.env.NEXT_PUBLIC_API_URL}/product-attributes/${attributeId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      onSuccess?.();
      onClose();
    } catch (error: unknown) {
      console.error("Delete attribute error:", error);

      if (axios.isAxiosError(error)) {
        setError(
          error.response?.data?.message ||
            "Failed to delete attribute. Please try again.",
        );
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (loading) return;

    setError("");
    onClose();
  };

  return (
    <Modal show={open} onHide={handleClose} centered backdrop="static">
      <Modal.Header closeButton={!loading}>
        <Modal.Title>Delete Attribute</Modal.Title>
      </Modal.Header>

      <Modal.Body>
        {error && <Alert variant="danger">{error}</Alert>}

        <p className="mb-0">Are you sure you want to delete this attribute?</p>
      </Modal.Body>

      <Modal.Footer>
        <CommonButton
          title="Cancel"
          type="button"
          onClick={handleClose}
          disabled={loading}
        >Cancel</CommonButton>

        <CommonButton
          title="Delete"
          type="button"
          onClick={handleDelete}
          disabled={loading || !attributeId}
          loading={loading}
        >Delete</CommonButton>
      </Modal.Footer>
    </Modal>
  );
};

export default DeleteAttributesModal;
