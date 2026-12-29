"use client";

import React, { useState } from "react";
import { Modal } from "react-bootstrap";
import axios from "axios";
import { useDispatch, useSelector } from "react-redux";

import CommonButton from "@/components/commonButton/CommonButton";
import { getCategories } from "../redux/slices/categorySlice";

import type { AppDispatch, RootState } from "@/app/redux/store";

interface DeleteCategoryModalProps {
  openDeleteModal: boolean;
  setOpenDeleteModal: React.Dispatch<React.SetStateAction<boolean>>;
  selectedCategoryId: string | null;
  selectedCategoryName?: string;
}

const DeleteCategoryModal = ({
  openDeleteModal,
  setOpenDeleteModal,
  selectedCategoryId,
}: DeleteCategoryModalProps) => {
  const dispatch = useDispatch<AppDispatch>();

  const token = useSelector((state: RootState) => state.auth?.user?.token);

  const [isDeleting, setIsDeleting] = useState(false);

  const handleClose = () => {
    if (isDeleting) return;
    setOpenDeleteModal(false);
  };

  const handleDelete = async () => {
    if (!selectedCategoryId) return;

    try {
      setIsDeleting(true);

      await axios.delete(
        `${process.env.NEXT_PUBLIC_API_URL}/categories/${selectedCategoryId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      await dispatch(getCategories());

      setOpenDeleteModal(false);
    } catch (error) {
      if (axios.isAxiosError(error)) {
        console.error(
          "Delete category error:",
          error.response?.data || error.message,
        );
      } else {
        console.error("Delete category error:", error);
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Modal
      show={openDeleteModal}
      onHide={handleClose}
      centered
      backdrop="static"
    >
      <Modal.Header closeButton style={{ border: "none" }}>
        <Modal.Title>Delete Category</Modal.Title>
      </Modal.Header>

      <Modal.Body>
        <p className="mb-2">Are you sure you want to Delete this Category?</p>

        <p className="text-muted mb-0">This action cannot be undone.</p>
      </Modal.Body>

      <Modal.Footer style={{ border: "none" }}>
        <div className="role-modal-actions">
          <CommonButton
            type="button"
            className="role-btn role-btn-close"
            onClick={handleClose}
            disabled={isDeleting}
          >
            Cancel
          </CommonButton>

          <CommonButton
            type="button"
            className="role-btn role-btn-create"
            onClick={handleDelete}
            disabled={isDeleting || !selectedCategoryId}
          >
            {isDeleting ? "Deleting..." : "Delete"}
          </CommonButton>
        </div>
      </Modal.Footer>
    </Modal>
  );
};

export default DeleteCategoryModal;
