"use client";

import React, { useRef, useState } from "react";
import axios from "axios";
import { Alert, Col, Form, Modal, Row, Spinner } from "react-bootstrap";
import { FiPlus, FiSave, FiX } from "react-icons/fi";
import { useDispatch, useSelector } from "react-redux";
import { getAttributes, type Attributes } from "../redux/slices/attributeSlice";
import type { AppDispatch, RootState } from "../redux/store";
import CommonButton from "@/components/commonButton/CommonButton";
import "./createAttributesModal.css";

interface EditAttributesModalProps {
  open: boolean;
  onClose: () => void;
  attribute: Attributes | null;
  onSuccess?: () => void;
}

const ATTRIBUTE_TYPES = [
  "text",
  "number",
  "boolean",
  "select",
  "multiselect",
  "color",
  "date",
];

function optionKey(label: string) {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

function AttributeEditor({
  attribute,
  onClose,
  onSuccess,
}: {
  attribute: Attributes;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const dispatch = useDispatch<AppDispatch>();
  const token = useSelector((state: RootState) => state.auth.user?.token);
  const initialOptions = (attribute.options ?? [])
    .map((option) =>
      typeof option === "string"
        ? option
        : option.label || option.name || option.value || "",
    )
    .filter(Boolean);
  const [name, setName] = useState(attribute.name);
  const [description, setDescription] = useState(attribute.description ?? "");
  const [type, setType] = useState(attribute.type ?? "text");
  const [unit, setUnit] = useState(attribute.unit ?? "");
  const [options, setOptions] = useState(initialOptions);
  const [optionInput, setOptionInput] = useState("");
  const [optionError, setOptionError] = useState("");
  const [isVariantAttribute, setIsVariantAttribute] = useState(
    attribute.isVariantAttribute ?? false,
  );
  const [isFilterable, setIsFilterable] = useState(
    attribute.isFilterable ?? true,
  );
  const [isRequired, setIsRequired] = useState(attribute.isRequired ?? false);
  const [status, setStatus] = useState(
    attribute.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
  );
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);
  const [validated, setValidated] = useState(false);
  const submitting = useRef(false);
  const supportsOptions = ["select", "multiselect", "color"].includes(type);

  const handleClose = () => {
    if (!submitting.current) onClose();
  };

  const addOption = () => {
    const label = optionInput.trim();
    if (!label || !optionKey(label)) {
      setOptionError("Enter an option containing letters or numbers.");
      return;
    }
    if (label.length > 120) {
      setOptionError("Use 120 characters or fewer for an option.");
      return;
    }
    if (options.some((option) => optionKey(option) === optionKey(label))) {
      setOptionError("This option already exists.");
      return;
    }
    setOptions((previous) => [...previous, label]);
    setOptionInput("");
    setOptionError("");
  };

  const refreshAttributes = async () => {
    try {
      await dispatch(getAttributes()).unwrap();
      onSuccess?.();
      onClose();
    } catch (error) {
      console.error("Refresh attributes error:", error);
      setErrorMessage(
        "Your changes were saved, but the list could not be refreshed. Retry refreshing below.",
      );
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current) return;
    setValidated(true);
    setErrorMessage("");
    if (
      !name.trim() ||
      name.trim().length > 120 ||
      !ATTRIBUTE_TYPES.includes(type)
    ) {
      setErrorMessage(
        "Enter an attribute name (up to 120 characters) and choose a valid type.",
      );
      return;
    }
    if (!attribute._id || !token) {
      setErrorMessage(
        !token
          ? "Your session has expired. Please sign in again."
          : "Attribute ID is missing.",
      );
      return;
    }
    if (!saved && supportsOptions && optionInput.trim()) {
      setOptionError("Add this option or clear the input before saving.");
      return;
    }

    submitting.current = true;
    setIsSubmitting(true);
    try {
      if (!saved) {
        // Omit unchanged options: the API reactivates and resets metadata on every supplied option.
        const optionsChanged =
          JSON.stringify(options) !== JSON.stringify(initialOptions);
        await axios.put(
          `${process.env.NEXT_PUBLIC_API_URL}/product-attributes/${attribute._id}`,
          {
            name: name.trim(),
            description: description.trim(),
            type,
            unit: unit.trim(),
            isVariantAttribute,
            isFilterable,
            isRequired,
            status,
            ...(supportsOptions && optionsChanged ? { options } : {}),
            ...(!supportsOptions && initialOptions.length > 0
              ? { options: [] }
              : {}),
          },
          { headers: { Authorization: `Bearer ${token}` } },
        );
        setSaved(true);
      }
      await refreshAttributes();
    } catch (error) {
      console.error(
        "Update attribute error:",
        axios.isAxiosError(error)
          ? error.response?.data || error.message
          : error,
      );
      setErrorMessage(
        (axios.isAxiosError<{ message?: string }>(error) &&
          error.response?.data?.message) ||
          "Unable to update this attribute. Please try again.",
      );
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      show
      onHide={handleClose}
      centered
      size="lg"
      backdrop="static"
      keyboard={!isSubmitting}
      aria-labelledby="edit-attribute-title"
    >
      <Form onSubmit={handleSubmit} noValidate aria-busy={isSubmitting}>
        <Modal.Header closeButton={!isSubmitting}>
          <div>
            <Modal.Title id="edit-attribute-title">
              Edit Product Attribute
            </Modal.Title>
            <p className="text-muted small mb-0 mt-1">
              Update the details and available values for {attribute.name}.
            </p>
          </div>
        </Modal.Header>
        <Modal.Body style={{ maxHeight: "65vh", overflowY: "auto" }}>
          {errorMessage && (
            <Alert variant={saved ? "warning" : "danger"}>{errorMessage}</Alert>
          )}
          {!token && (
            <Alert variant="warning">
              Sign in to save changes to this attribute.
            </Alert>
          )}
          <fieldset disabled={isSubmitting || saved}>
            <Row className="g-3">
              <Col md={6}>
                <Form.Group controlId="edit-attribute-name">
                  <Form.Label>
                    Attribute Name <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Control
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="e.g. Size"
                    required
                    maxLength={120}
                    autoFocus
                    isInvalid={validated && !name.trim()}
                  />
                  <Form.Control.Feedback type="invalid">
                    Enter an attribute name.
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group controlId="edit-attribute-type">
                  <Form.Label>
                    Attribute Type <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Select
                    value={type}
                    onChange={(event) => {
                      setType(event.target.value);
                      setOptionError("");
                    }}
                    required
                  >
                    {ATTRIBUTE_TYPES.map((value) => (
                      <option key={value} value={value}>
                        {value.charAt(0).toUpperCase() + value.slice(1)}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col xs={12}>
                <Form.Group controlId="edit-attribute-description">
                  <Form.Label>Description</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={3}
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="Describe this product attribute"
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group controlId="edit-attribute-unit">
                  <Form.Label>Unit</Form.Label>
                  <Form.Control
                    value={unit}
                    onChange={(event) => setUnit(event.target.value)}
                    placeholder="e.g. ml, kg, cm"
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group controlId="edit-attribute-status">
                  <Form.Label>Status</Form.Label>
                  <Form.Select
                    value={status}
                    onChange={(event) => setStatus(event.target.value)}
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              {supportsOptions ? (
                <Col xs={12}>
                  <div className="attribute-options-wrapper">
                    <Form.Group controlId="edit-attribute-option">
                      <Form.Label>Options</Form.Label>
                      <div className="d-flex align-items-start gap-2">
                        <div className="flex-grow-1">
                          <Form.Control
                            value={optionInput}
                            maxLength={120}
                            placeholder="Enter an option, e.g. Large"
                            onChange={(event) => {
                              setOptionInput(event.target.value);
                              setOptionError("");
                            }}
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                event.preventDefault();
                                addOption();
                              }
                            }}
                            isInvalid={Boolean(optionError)}
                          />
                          <Form.Control.Feedback type="invalid">
                            {optionError}
                          </Form.Control.Feedback>
                        </div>
                        <CommonButton
                          type="button"
                          variant="dark"
                          onClick={addOption}
                          disabled={!optionInput.trim()}
                          leftIcon={<FiPlus aria-hidden="true" />}
                        >
                          Add
                        </CommonButton>
                      </div>
                    </Form.Group>
                    <div className="d-flex flex-column gap-2 mt-3">
                      {options.length === 0 && (
                        <p className="text-muted small mb-0">
                          No options added yet.
                        </p>
                      )}
                      {options.map((option, index) => (
                        <div
                          key={`${option}-${index}`}
                          className="attribute-option-item"
                        >
                          <span className="attribute-option-name text-break">
                            {option}
                          </span>
                          <button
                            type="button"
                            className="attribute-option-remove"
                            aria-label={`Remove ${option}`}
                            onClick={() =>
                              setOptions((previous) =>
                                previous.filter(
                                  (_, optionIndex) => optionIndex !== index,
                                ),
                              )
                            }
                          >
                            <FiX aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                    <Form.Text>
                      Removing an option updates the attribute&apos;s available
                      values when you save.
                    </Form.Text>
                  </div>
                </Col>
              ) : (
                initialOptions.length > 0 && (
                  <Col xs={12}>
                    <Alert variant="warning" className="mb-0">
                      Saving this type will remove the existing options. Switch
                      back to Select, Multiselect or Color to keep them.
                    </Alert>
                  </Col>
                )
              )}
              <Col xs={12}>
                <div className="border rounded p-3 d-flex flex-wrap gap-3">
                  <Form.Check
                    id="edit-attribute-variant"
                    type="switch"
                    label="Variant attribute"
                    checked={isVariantAttribute}
                    onChange={(event) =>
                      setIsVariantAttribute(event.target.checked)
                    }
                  />
                  <Form.Check
                    id="edit-attribute-filterable"
                    type="switch"
                    label="Filterable"
                    checked={isFilterable}
                    onChange={(event) => setIsFilterable(event.target.checked)}
                  />
                  <Form.Check
                    id="edit-attribute-required"
                    type="switch"
                    label="Required"
                    checked={isRequired}
                    onChange={(event) => setIsRequired(event.target.checked)}
                  />
                </div>
              </Col>
            </Row>
          </fieldset>
        </Modal.Body>
        <Modal.Footer>
          <div className="role-modal-actions">
            <CommonButton
              type="button"
              className="role-btn role-btn-close"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              {saved ? "Close" : "Cancel"}
            </CommonButton>
            <CommonButton
              type="submit"
              className="role-btn role-btn-create"
              disabled={isSubmitting || !token}
              leftIcon={
                isSubmitting ? (
                  <Spinner animation="border" size="sm" />
                ) : (
                  <FiSave aria-hidden="true" />
                )
              }
            >
              {isSubmitting
                ? "Saving..."
                : saved
                  ? "Retry refresh"
                  : "Update Attribute"}
            </CommonButton>
          </div>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}

export default function EditAttributesModal({
  open,
  onClose,
  attribute,
  onSuccess,
}: EditAttributesModalProps) {
  if (!open) return null;
  if (!attribute) {
    return (
      <Modal
        show
        onHide={onClose}
        centered
        aria-labelledby="edit-attribute-missing-title"
      >
        <Modal.Header closeButton>
          <Modal.Title id="edit-attribute-missing-title">
            Edit Product Attribute
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Alert variant="warning">Select an attribute to edit.</Alert>
        </Modal.Body>
        <Modal.Footer>
          <CommonButton onClick={onClose}>Close</CommonButton>
        </Modal.Footer>
      </Modal>
    );
  }
  return (
    <AttributeEditor
      key={attribute._id}
      attribute={attribute}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}
