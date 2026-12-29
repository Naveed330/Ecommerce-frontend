"use client";

import React, { useEffect, useRef, useState } from "react";
import { Alert, Col, Form, Modal, Row, Spinner } from "react-bootstrap";
import Image from "next/image";
import axios from "axios";
import { useDispatch, useSelector } from "react-redux";
import { FiFolder, FiImage, FiSave, FiUpload } from "react-icons/fi";
import { categoryUpdated, type Category } from "@/app/redux/slices/categorySlice";
import type { AppDispatch, RootState } from "@/app/redux/store";
import CommonButton from "@/components/commonButton/CommonButton";
import "./EditCategoryModal.css";

interface EditCategoryModalProps {
    openEditModal: boolean;
    setOpenEditModal: React.Dispatch<React.SetStateAction<boolean>>;
    selectedCategoryIdForEdit: string | null;
    setSelectedCategoryIdForEdit: React.Dispatch<React.SetStateAction<string | null>>;
    onUpdated?: (name: string) => void;
}

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

function CategoryEditor({
    category,
    onClose,
    onUpdated,
}: {
    category: Category;
    onClose: () => void;
    onUpdated?: (name: string) => void;
}) {
    const dispatch = useDispatch<AppDispatch>();
    const token = useSelector((state: RootState) => state.auth.user?.token);
    const [name, setName] = useState(category.name);
    const [description, setDescription] = useState(category.description ?? "");
    const [isActive, setIsActive] = useState(category.status === "ACTIVE");
    const [image, setImage] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState(category.imageUrl ?? "");
    const [imageError, setImageError] = useState("");
    const [errorMessage, setErrorMessage] = useState("");
    const [isUpdating, setIsUpdating] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const fileInput = useRef<HTMLInputElement>(null);
    const saving = useRef(false);

    useEffect(() => {
        return () => {
            if (imagePreview.startsWith("blob:")) URL.revokeObjectURL(imagePreview);
        };
    }, [imagePreview]);

    const hasChanges = name.trim() !== category.name
        || description.trim() !== (category.description ?? "")
        || isActive !== (category.status === "ACTIVE")
        || image !== null;
    const nameError = !name.trim()
        ? "Enter a category name."
        : name.trim().length > 150 ? "Use 150 characters or fewer." : "";

    const handleClose = () => {
        if (!saving.current) onClose();
    };

    const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        if (!IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_SIZE) {
            setImageError("Choose a JPG, PNG, WebP or GIF image up to 5 MB.");
            event.target.value = "";
            return;
        }
        setImageError("");
        setImage(file);
        setImagePreview(URL.createObjectURL(file));
    };

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (saving.current) return;
        setSubmitted(true);
        setErrorMessage("");
        if (nameError || imageError) return;
        if (!token) {
            setErrorMessage("Your session has expired. Sign in again before saving.");
            return;
        }
        if (!hasChanges) return;

        saving.current = true;
        setIsUpdating(true);
        try {
            const payload = new FormData();
            payload.append("name", name.trim());
            payload.append("description", description.trim());
            payload.append("status", isActive ? "ACTIVE" : "INACTIVE");
            if (image) payload.append("image", image);

            const response = await axios.put<{ category: Category }>(
                `${process.env.NEXT_PUBLIC_API_URL}/categories/${category._id}`,
                payload,
                { headers: { Authorization: `Bearer ${token}` } },
            );
            dispatch(categoryUpdated(response.data.category));
            onUpdated?.(response.data.category.name);
            onClose();
        } catch (error) {
            console.error(
                "Update category error:",
                axios.isAxiosError(error) ? error.response?.data || error.message : error,
            );
            setErrorMessage(
                (axios.isAxiosError<{ message?: string }>(error) && error.response?.data?.message)
                || "Unable to update this category. Please try again.",
            );
        } finally {
            saving.current = false;
            setIsUpdating(false);
        }
    };

    return (
        <Modal show onHide={handleClose} centered size="lg" scrollable backdrop="static"
            keyboard={!isUpdating} className="category-edit-modal"
            aria-labelledby="edit-category-title" aria-describedby="edit-category-subtitle">
            <Form onSubmit={handleSubmit} noValidate aria-busy={isUpdating}>
                <Modal.Header closeButton={!isUpdating}>
                    <div className="category-edit-heading">
                        <span className="category-edit-icon"><FiFolder aria-hidden="true" size={22} /></span>
                        <div>
                            <Modal.Title id="edit-category-title">Edit category</Modal.Title>
                            <p id="edit-category-subtitle">Update the details for <strong>{category.name}</strong>.</p>
                        </div>
                    </div>
                </Modal.Header>
                <Modal.Body>
                    {errorMessage && <Alert variant="danger">{errorMessage}</Alert>}
                    {!token && <Alert variant="warning">Sign in to save changes to this category.</Alert>}
                    <fieldset disabled={isUpdating}>
                        <Row className="g-4">
                            <Col md={7}>
                                <h3 className="category-edit-section-title">Category details</h3>
                                <Form.Group controlId="edit-category-name" className="mb-4">
                                    <Form.Label>Category name <span className="text-danger">*</span></Form.Label>
                                    <Form.Control type="text" value={name} onChange={(event) => setName(event.target.value)}
                                        maxLength={150} required autoFocus placeholder="e.g. Oud perfumes"
                                        isInvalid={submitted && Boolean(nameError)}
                                        aria-describedby="edit-category-name-help edit-category-name-error" />
                                    <Form.Control.Feedback type="invalid" id="edit-category-name-error">{nameError}</Form.Control.Feedback>
                                    <Form.Text id="edit-category-name-help">Use a clear name customers can easily recognize.</Form.Text>
                                </Form.Group>
                                <Form.Group controlId="edit-category-description">
                                    <Form.Label>Description <span className="category-edit-optional">(optional)</span></Form.Label>
                                    <Form.Control as="textarea" rows={5} value={description}
                                        onChange={(event) => setDescription(event.target.value)}
                                        placeholder="Describe what customers will find in this category."
                                        aria-describedby="edit-category-description-help" />
                                    <Form.Text id="edit-category-description-help">A short introduction to this collection.</Form.Text>
                                </Form.Group>
                            </Col>
                            <Col md={5}>
                                <h3 className="category-edit-section-title">Category image</h3>
                                <div className="category-edit-image">
                                    {imagePreview ? (
                                        <Image src={imagePreview} alt={`Preview for ${name || category.name}`}
                                            width={320} height={220} unoptimized />
                                    ) : (
                                        <div className="category-edit-image-empty">
                                            <FiImage size={34} aria-hidden="true" />
                                            <span>No image added</span>
                                        </div>
                                    )}
                                </div>
                                <Form.Group controlId="edit-category-image" className="mt-3">
                                    <Form.Label className="visually-hidden">Choose category image</Form.Label>
                                    <Form.Control ref={fileInput} type="file" accept={IMAGE_TYPES.join(",")}
                                        onChange={handleImageChange} isInvalid={Boolean(imageError)}
                                        aria-describedby="edit-category-image-help edit-category-image-error" />
                                    <Form.Control.Feedback type="invalid" id="edit-category-image-error">{imageError}</Form.Control.Feedback>
                                    <Form.Text id="edit-category-image-help">JPG, PNG, WebP or GIF. Maximum 5 MB.</Form.Text>
                                </Form.Group>
                                <div className="category-edit-image-caption" aria-live="polite">
                                    <FiUpload aria-hidden="true" />
                                    <span>{image ? image.name : "Your current image is kept unless you choose a new one."}</span>
                                </div>
                                {image && (
                                    <CommonButton type="button" variant="outline" size="small" onClick={() => {
                                        setImage(null);
                                        setImagePreview(category.imageUrl ?? "");
                                        setImageError("");
                                        if (fileInput.current) fileInput.current.value = "";
                                    }}>Undo image change</CommonButton>
                                )}
                            </Col>
                            <Col xs={12}>
                                <div className={`category-edit-status ${isActive ? "is-active" : ""}`}>
                                    <div>
                                        <h3 className="category-edit-section-title mb-1">Storefront visibility</h3>
                                        <p>{isActive ? "Active categories are visible to customers." : "Inactive categories are hidden from the storefront."}</p>
                                    </div>
                                    <Form.Check type="switch" id="edit-category-status"
                                        checked={isActive} onChange={(event) => setIsActive(event.target.checked)}
                                        label={isActive ? "Active" : "Inactive"} />
                                </div>
                            </Col>
                        </Row>
                    </fieldset>
                </Modal.Body>
                <Modal.Footer>
                    <span className="category-edit-save-note">{isUpdating ? "Saving your changes..." : hasChanges ? "You have unsaved changes." : "No changes yet."}</span>
                    <div className="role-modal-actions">
                        <CommonButton type="button" className="role-btn role-btn-close" onClick={handleClose} disabled={isUpdating}>Cancel</CommonButton>
                        <CommonButton type="submit" className="role-btn role-btn-create"
                            disabled={isUpdating || !hasChanges || !token || Boolean(imageError)}
                            leftIcon={isUpdating ? <Spinner animation="border" size="sm" /> : <FiSave aria-hidden="true" />}>
                            {isUpdating ? "Saving..." : "Save changes"}
                        </CommonButton>
                    </div>
                </Modal.Footer>
            </Form>
        </Modal>
    );
}

export default function EditCategoryModal({
    openEditModal,
    setOpenEditModal,
    selectedCategoryIdForEdit,
    setSelectedCategoryIdForEdit,
    onUpdated,
}: EditCategoryModalProps) {
    const { category, isLoading } = useSelector((state: RootState) => state.category);
    const selectedCategory = category?.categories?.find((item) => item._id === selectedCategoryIdForEdit);
    const handleClose = () => {
        setOpenEditModal(false);
        setSelectedCategoryIdForEdit(null);
    };

    if (!openEditModal) return null;
    if (!selectedCategory) {
        return (
            <Modal show onHide={handleClose} centered aria-labelledby="edit-category-missing-title">
                <Modal.Header closeButton><Modal.Title id="edit-category-missing-title">Edit category</Modal.Title></Modal.Header>
                <Modal.Body>
                    {isLoading ? <div role="status"><Spinner animation="border" size="sm" className="me-2" />Loading category...</div>
                        : <Alert variant="warning">This category is no longer available. Close this window and refresh the category list.</Alert>}
                </Modal.Body>
                <Modal.Footer><CommonButton onClick={handleClose}>Close</CommonButton></Modal.Footer>
            </Modal>
        );
    }

    return <CategoryEditor key={selectedCategory._id} category={selectedCategory} onClose={handleClose} onUpdated={onUpdated} />;
}
