/* eslint-disable @typescript-eslint/no-explicit-any */

"use client";

import React, { useState } from "react";
import { Modal, Button, Form } from "react-bootstrap";
import axios from "axios";
import { useDispatch, useSelector } from "react-redux";
import CommonInputField from "@/components/commonInputField/CommonInputField";
import type { AppDispatch, RootState } from "../redux/store";
import { getbrands } from "../redux/slices/brandsSlice";
import CommonButton from "@/components/commonButton/CommonButton";
import DeleteBrandsModal from "./DeleteBrandsModal";

interface CreateBrandsModalProps {
    openBrandsModal: boolean;
    setOpenBrandsModal: React.Dispatch<React.SetStateAction<boolean>>;
    onBrandCreated?: () => void;
}

const CreateBrandsModal = ({
    openBrandsModal,
    setOpenBrandsModal,
    onBrandCreated,
}: CreateBrandsModalProps) => {
    const token = useSelector(
        (state: RootState) => state.auth?.user?.token
    );
    const dispatch = useDispatch<AppDispatch>(); 

    const [formData, setFormData] = useState({
        name: "",
        description: "",
        website: "",
    });

    const [logo, setLogo] = useState<File | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState("");

    const handleChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
        const { name, value } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleLogoChange = (
        e: React.ChangeEvent<HTMLInputElement>
    ) => {
        const file = e.target.files?.[0] || null;
        setLogo(file);
    };

    const handleClose = () => {
        if (isSubmitting) return;

        setOpenBrandsModal(false);

        setFormData({
            name: "",
            description: "",
            website: "",
        });

        setLogo(null);
        setError("");
    };

    const handleSubmit = async (
        e: React.FormEvent<HTMLFormElement>
    ) => {
        e.preventDefault();

        if (!formData.name.trim()) {
            setError("Brand name is required.");
            return;
        }

        try {
            setIsSubmitting(true);
            setError("");

            const data = new FormData();

            data.append("name", formData.name.trim());
            data.append(
                "description",
                formData.description.trim()
            );
            data.append("website", formData.website.trim());

            if (logo) {
                data.append("logo", logo);
            }

            await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/brands`, data, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "multipart/form-data",
                },
            });

            dispatch(getbrands());
            onBrandCreated?.();

            handleClose();
        } catch (error: any) {
            console.error("Create brand error:", error);

            setError(
                error?.response?.data?.message ||
                "Failed to create brand. Please try again."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <>
        <Modal
            show={openBrandsModal}
            onHide={handleClose}
            centered
            size="lg"
            backdrop="static"
        >
            <Form onSubmit={handleSubmit}>
                <Modal.Header closeButton>
                    <Modal.Title>Create Brand</Modal.Title>
                </Modal.Header>

                <Modal.Body>
                    {error && (
                        <div className="alert alert-danger mb-3">
                            {error}
                        </div>
                    )}

                    <div className="row g-3">
                        {/* Name */}
                        <div className="col-md-12">
                            <CommonInputField
                                label="Brand Name"
                                name="name"
                                type="text"
                                placeholder="Enter brand name"
                                value={formData.name}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        {/* Website */}
                        <div className="col-md-12">
                            <CommonInputField
                                label="Website"
                                name="website"
                                type="url"
                                placeholder="https://example.com"
                                value={formData.website}
                                onChange={handleChange}
                            />
                        </div>

                        {/* Logo */}
                        <div className="col-md-12">
                            <Form.Group>
                                <Form.Label>
                                    Logo
                                </Form.Label>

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
                        </div>
                    </div>
                </Modal.Body>


                <Modal.Footer>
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
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? "Creating..." : "Create Brand"}
                        </CommonButton>

                    </div>
                </Modal.Footer>


            </Form>
        </Modal>


        
        </>
    );
};

export default CreateBrandsModal;

