"use client";

import React, { useEffect, useState } from "react";
import axios from "axios";
import { useSelector, useDispatch } from "react-redux";
import { Modal, Form, Button, Spinner, Alert } from "react-bootstrap";
import type { AppDispatch, RootState } from "../redux/store";
import { getbrands, type Brands } from "../redux/slices/brandsSlice";

interface EditBrandModalProps {
  setOpenEditModal: React.Dispatch<React.SetStateAction<boolean>>;
  open: boolean;
  onClose: () => void;
  brandToEdit: Brands | null;
  onSuccess?: () => void;
}

const EditBrandModal = ({
  setOpenEditModal,
  open,
  onClose,
  brandToEdit,
  onSuccess,
}: EditBrandModalProps) => {
  const token = useSelector((state: RootState) => state.auth?.user?.token);
  const dispatch = useDispatch<AppDispatch>();
  const [formData, setFormData] = useState({
    name: "",
    website: "",
  });

  const [logo, setLogo] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Populate form with existing brand details
  useEffect(() => {
    if (brandToEdit) {
      setFormData({
        name: brandToEdit.name || "",
        website: brandToEdit.website || "",
      });

      setLogo(null);
      setError("");
      setSuccess("");
    }
  }, [brandToEdit, open]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];

    if (file) {
      setLogo(file);
    }
  };

  const handleClose = () => {
    onClose?.();
    setOpenEditModal?.(false);
    setError("");
    setSuccess("");
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!brandToEdit?._id) {
      setError("Brand ID is missing.");
      return;
    }

    if (!token) {
      setError("Authentication token not found. Please login again.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      setSuccess("");

      const payload = new FormData();

      payload.append("name", formData.name.trim());
      payload.append("website", formData.website.trim());

      // Only send logo when a new file is selected
      if (logo) {
        payload.append("logo", logo);
      }

      const response = await axios.put(
        `${process.env.NEXT_PUBLIC_API_URL}/brands/${brandToEdit._id}`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      setSuccess(response.data?.message || "Brand updated successfully.");

      onSuccess?.();
      // Refresh brands list
      await dispatch(getbrands());
      setTimeout(() => {
        handleClose();
      }, 800);
    } catch (err) {
      console.error("Update brand error:", err);

      setError(
        (axios.isAxiosError(err) && err.response?.data?.message) ||
          "Failed to update brand. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal show={open} onHide={handleClose} centered backdrop="static">
      <Modal.Header closeButton>
        <Modal.Title>Edit Brand</Modal.Title>
      </Modal.Header>

      <Form onSubmit={handleSubmit}>
        <Modal.Body>
          {error && <Alert variant="danger">{error}</Alert>}

          {success && <Alert variant="success">{success}</Alert>}

          <Form.Group className="mb-3">
            <Form.Label>Brand Name</Form.Label>
            <Form.Control
              type="text"
              name="name"
              placeholder="Enter brand name"
              value={formData.name}
              onChange={handleChange}
              required
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Website</Form.Label>
            <Form.Control
              type="url"
              name="website"
              placeholder="https://example.com"
              value={formData.website}
              onChange={handleChange}
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Brand Logo</Form.Label>

            {brandToEdit?.logoUrl && (
              <div className="mb-2">
                <img
                  src={brandToEdit.logoUrl}
                  alt="Current brand logo"
                  style={{
                    width: "80px",
                    height: "80px",
                    objectFit: "contain",
                    border: "1px solid #ddd",
                    borderRadius: "8px",
                    padding: "5px",
                  }}
                />
                <div className="text-muted small mt-1">Current logo</div>
              </div>
            )}

            <Form.Control
              type="file"
              accept="image/*"
              onChange={handleLogoChange}
            />

            {logo && (
              <small className="text-muted d-block mt-2">
                Selected: {logo.name}
              </small>
            )}
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button
            variant="secondary"
            onClick={handleClose}
            className="role-btn role-btn-close"
            disabled={loading}
          >
            Cancel
          </Button>

          <Button
            variant="primary"
            type="submit"
            className="role-btn role-btn-create"
            disabled={loading}
          >
            {loading ? (
              <>
                <Spinner animation="border" size="sm" className="me-2" />
                Updating...
              </>
            ) : (
              "Update Brand"
            )}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default EditBrandModal;
