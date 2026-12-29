"use client";

import React, { useState } from "react";
import { Modal, Form, Row, Col } from "react-bootstrap";
import axios from "axios";
import { useDispatch, useSelector } from "react-redux";

import CommonInputField from "@/components/commonInputField/CommonInputField";
import CommonButton from "@/components/commonButton/CommonButton";
import { getCategories } from "../redux/slices/categorySlice";

import type { AppDispatch, RootState } from "@/app/redux/store";

interface CreateCategoryModalProps {
  openCategoryModal: boolean;
  setopenCategoryModal: React.Dispatch<React.SetStateAction<boolean>>;
}

interface CategoryFormData {
  name: string;
  parent: string;
  image: File | null;
  status: boolean;
}

const initialFormData: CategoryFormData = {
  name: "",
  parent: "",
  image: null,
  status: false,
};

const CreateCategoryModal = ({
  openCategoryModal,
  setopenCategoryModal,
}: CreateCategoryModalProps) => {
  const token = useSelector((state: RootState) => state.auth?.user?.token);

  const dispatch = useDispatch<AppDispatch>();

  const [formData, setFormData] = useState<CategoryFormData>({
    ...initialFormData,
  });

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleClose = () => {
    if (isSubmitting) return;

    setopenCategoryModal(false);
    setFormData({ ...initialFormData });
  };

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;

    setFormData((prev) => ({
      ...prev,
      image: file,
    }));
  };

  const handleStatusChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({
      ...prev,
      status: e.target.checked,
    }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!formData.name.trim()) return;

    try {
      setIsSubmitting(true);

      const payload = new FormData();

      payload.append("name", formData.name.trim());
      payload.append("parent", formData.parent);
      payload.append("status", formData.status ? "ACTIVE" : "INACTIVE");

      if (formData.image) {
        payload.append("image", formData.image);
      }

      await axios.post(
        `${process.env.NEXT_PUBLIC_API_URL}/categories`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      await dispatch(getCategories());

      handleClose();
    } catch (error) {
      if (axios.isAxiosError(error)) {
        console.error(
          "Create category error:",
          error.response?.data || error.message,
        );
      } else {
        console.error("Create category error:", error);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      show={openCategoryModal}
      onHide={handleClose}
      centered
      backdrop="static"
    >
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton style={{ border: "none" }}>
          <Modal.Title>Create Category</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <Row className="g-3">
            {/* Category Name */}
            <Col md={12}>
              <CommonInputField
                label="Category Name"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                placeholder="Enter category name"
                required
              />
            </Col>

            {/* Category Image */}
            <Col md={12}>
              <Form.Group>
                <Form.Label>Category Image</Form.Label>

                <Form.Control
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                />
              </Form.Group>

              {formData.image && (
                <small className="text-muted d-block mt-1">
                  Selected: {formData.image.name}
                </small>
              )}
            </Col>

            {/* Category Status */}
            <Col md={12}>
              <div className="d-flex align-items-center justify-content-between border rounded p-3">
                <div>
                  <Form.Label className="mb-0 fw-semibold">
                    Category Status
                  </Form.Label>

                  <small className="text-muted d-block">
                    {formData.status
                      ? "Category is active"
                      : "Category is inactive"}
                  </small>
                </div>

                <Form.Check
                  type="switch"
                  id="category-status"
                  checked={formData.status}
                  onChange={handleStatusChange}
                  label={formData.status ? "Active" : "Inactive"}
                />
              </div>
            </Col>
          </Row>
        </Modal.Body>

        <Modal.Footer style={{ border: "none" }}>
          <div className="role-modal-actions">
            <CommonButton
              type="button"
              className="role-btn role-btn-close"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              Cancel
            </CommonButton>

            <CommonButton
              type="submit"
              className="role-btn role-btn-create"
              disabled={isSubmitting || !formData.name.trim()}
            >
              {isSubmitting ? "Creating..." : "Create Category"}
            </CommonButton>
          </div>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default CreateCategoryModal;
