"use client";

import React, { useMemo, useRef, useState } from "react";
import { Col, Form, Modal, Row } from "react-bootstrap";
import { useSelector } from "react-redux";
import axios from "axios";
import { FiImage, FiPlus, FiTrash2, FiUploadCloud, FiX } from "react-icons/fi";

import VariantPricing from "./VariantPricing";
import { calculatePrice, priceDraft, saleSchedule, type PriceDraft } from "./pricing";
import CommonButton from "@/components/commonButton/CommonButton";
import type { RootState } from "../redux/store";
import FilePreviewImage from "./FilePreviewImage";
import {
  getCombinationKey,
  type EditableVariant,
  type VariantAttributeKey,
  type VariantAttributeRef,
  type VariantImage,
} from "./variantUtils";
import "../roles/deleteModalStyle.css";

interface VariantFormModalProps {
  productId: string;
  productName?: string;
  attributeKeys: VariantAttributeKey[];
  existingVariants: EditableVariant[];
  /** Present when editing; omitted when adding a new variant. */
  variant?: EditableVariant;
  onClose: () => void;
  onSaved: () => void;
}

const toNumber = (value: string) => (value.trim() === "" ? 0 : Number(value));

const MAX_IMAGE_SIZE_MB = 5;
const MAX_IMAGES = 10;

interface WarehouseRow {
  key: string;
  warehouse: string;
  warehouseName?: string;
  quantity: string;
  unitCost: string;
  reason: string;
}

// Mounted only while open, so the initial form state comes straight from props.
const VariantFormModal = ({
  productId,
  productName,
  attributeKeys,
  existingVariants,
  variant,
  onClose,
  onSaved,
}: VariantFormModalProps) => {
  const isEdit = Boolean(variant?._id);
    console.log(attributeKeys,'attributeKeys')
  const token = useSelector((state: RootState) => state.auth.user?.token);
  const warehouseState = useSelector(
    (state: RootState) => state.wearhouse.wearhouse,
  );
  const warehouses = Array.isArray(warehouseState) ? warehouseState : [];

  const initialSelections = useMemo(() => {
    const selections: Record<string, string> = {};
    attributeKeys.forEach((key) => {
      selections[key.id] =
        variant?.attributes.find((item) => item.attribute === key.id)?.option ||
        "";
    });
    return selections;
  }, [attributeKeys, variant]);

  const [selections, setSelections] =
    useState<Record<string, string>>(initialSelections);
  const [name, setName] = useState(variant?.name || "");
  const [nameTouched, setNameTouched] = useState(isEdit);
  const [sku, setSku] = useState(variant?.sku || "");
  const [barcode, setBarcode] = useState(variant?.barcode || "");
  const [editedPricing, setEditedPricing] = useState<PriceDraft | null>(null);
  const pricing = editedPricing ?? priceDraft(variant);
  const [costPrice, setCostPrice] = useState(String(variant?.costPrice ?? ""));
  const [weight, setWeight] = useState(String(variant?.weight ?? ""));
  const [weightUnit, setWeightUnit] = useState(variant?.weightUnit || "kg");
  const [status, setStatus] = useState(variant?.status || "ACTIVE");

  const rowKeyRef = useRef(0);
  const nextRowKey = () => `row-${rowKeyRef.current++}`;

  const [warehouseRows, setWarehouseRows] = useState<WarehouseRow[]>(() =>
    (variant?.warehouses ?? []).map((item, index) => ({
      key: `existing-${index}`,
      warehouse: item.warehouse,
      warehouseName: item.warehouseName,
      quantity: String(item.quantity ?? 0),
      unitCost: String(item.unitCost ?? variant?.costPrice ?? ""),
      reason: item.reason || "Stock adjustment",
    })),
  );

  const [existingImages, setExistingImages] = useState<VariantImage[]>(
    variant?.images ?? [],
  );
  const [newImages, setNewImages] = useState<File[]>([]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const totalStock = warehouseRows.reduce(
    (sum, row) => sum + (Number(row.quantity) || 0),
    0,
  );

  const addWarehouseRow = () => {
    setWarehouseRows((rows) => [
      ...rows,
      {
        key: nextRowKey(),
        warehouse: "",
        quantity: "",
        unitCost: costPrice,
        reason: isEdit ? "Stock adjustment" : "Initial stock setup",
      },
    ]);
  };

  const updateWarehouseRow = (
    key: string,
    field: keyof Omit<WarehouseRow, "key">,
    value: string,
  ) => {
    setWarehouseRows((rows) =>
      rows.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
    );
  };

  const removeWarehouseRow = (key: string) => {
    setWarehouseRows((rows) => rows.filter((row) => row.key !== key));
  };

  const handleImagesSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    const invalidType = files.find((file) => !file.type.startsWith("image/"));
    if (invalidType) {
      setError(`"${invalidType.name}" is not an image file.`);
      return;
    }

    const tooLarge = files.find(
      (file) => file.size > MAX_IMAGE_SIZE_MB * 1024 * 1024,
    );
    if (tooLarge) {
      setError(`"${tooLarge.name}" is larger than ${MAX_IMAGE_SIZE_MB} MB.`);
      return;
    }

    if (existingImages.length + newImages.length + files.length > MAX_IMAGES) {
      setError(`A variant can have up to ${MAX_IMAGES} images.`);
      return;
    }

    setError("");
    setNewImages((images) => [...images, ...files]);
  };

  const buildAutoName = (nextSelections: Record<string, string>) => {
    const labels = attributeKeys
      .map(
        (key) =>
          key.options.find((option) => option.value === nextSelections[key.id])
            ?.label,
      )
      .filter(Boolean);

    return labels.length > 0
      ? `${productName || "Product"} - ${labels.join(" - ")}`
      : "";
  };

  const handleOptionChange = (attributeId: string, optionId: string) => {
    const nextSelections = { ...selections, [attributeId]: optionId };
    setSelections(nextSelections);

    if (!nameTouched) {
      setName(buildAutoName(nextSelections));
    }
  };

  const handleClose = () => {
    if (!saving) onClose();
  };

  const validate = (attributes: VariantAttributeRef[]): string => {
    if (!name.trim()) return "Variant name is required.";

    const missing = attributeKeys.find(
      (key) => key.required && !selections[key.id],
    );
    if (missing) return `Please select a ${missing.name} option.`;

    if ((!isEdit || editedPricing) && !calculatePrice(pricing)) return "Check the regular price and discount.";
    const prices = [costPrice, weight];
    if (
      prices.some(
        (value) =>
          value.trim() !== "" &&
          (Number.isNaN(Number(value)) || Number(value) < 0),
      )
    ) {
      return "Prices and weight must be zero or positive numbers.";
    }

    if (attributes.length > 0) {
      const key = getCombinationKey(attributes);
      const duplicate = existingVariants.some(
        (item) =>
          item._id !== variant?._id &&
          getCombinationKey(item.attributes) === key,
      );
      if (duplicate)
        return "A variant with this attribute combination already exists.";
    }

    if (warehouseRows.some((row) => !row.warehouse)) {
      return "Select a warehouse for every stock row, or remove the empty row.";
    }

    const warehouseIds = warehouseRows.map((row) => row.warehouse);
    if (new Set(warehouseIds).size !== warehouseIds.length) {
      return "Each warehouse can only be added once.";
    }

    const invalidQuantity = warehouseRows.find(
      (row) =>
        row.quantity.trim() === "" ||
        !Number.isInteger(Number(row.quantity)) ||
        Number(row.quantity) < 0,
    );
    if (invalidQuantity) {
      return "Stock quantities must be whole numbers of zero or more.";
    }

    const invalidCost = warehouseRows.find(
      (row) =>
        row.unitCost.trim() !== "" &&
        (Number.isNaN(Number(row.unitCost)) || Number(row.unitCost) < 0),
    );
    if (invalidCost) {
      return "Unit cost must be zero or a positive number.";
    }

    return "";
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    const attributes: VariantAttributeRef[] = attributeKeys
      .filter((key) => selections[key.id])
      .map((key) => ({ attribute: key.id, option: selections[key.id] }));

    const validationError = validate(attributes);
    if (validationError) {
      setError(validationError);
      return;
    }

    // Multipart so image files can be sent; nested fields are JSON strings like the full-setup endpoint.
    const formData = new FormData();
    formData.append("name", name.trim());
    formData.append("sku", sku.trim());
    formData.append("barcode", barcode.trim());
    formData.append("attributes", JSON.stringify(attributes));
    if (!isEdit || editedPricing) {
      const prices = calculatePrice(pricing);
      if (!prices) return;
      for (const [field, amount] of Object.entries(prices)) {
        formData.append(field, String(amount ?? 0));
      }
      for (const [field, amount] of Object.entries(saleSchedule(pricing))) {
        formData.append(field, String(amount ?? ""));
      }
    }
    formData.append("costPrice", String(toNumber(costPrice)));
    formData.append("weight", String(toNumber(weight)));
    formData.append("weightUnit", weightUnit);
    formData.append("status", status);
    formData.append(
      "warehouses",
      JSON.stringify(
        warehouseRows.map((row) => ({
          warehouse: row.warehouse,
          quantity: toNumber(row.quantity),
          unitCost: toNumber(row.unitCost),
          reason: row.reason.trim() || (isEdit ? "Stock adjustment" : "Initial stock setup"),
        })),
      ),
    );

    if (isEdit) {
      // Images the user kept; anything missing from this list should be removed server-side.
      formData.append(
        "existingImages",
        JSON.stringify(
          existingImages.map((image, index) => ({ ...image, sortOrder: index })),
        ),
      );
    }

    newImages.forEach((file) => formData.append("images", file));

    const baseUrl = `${process.env.NEXT_PUBLIC_API_URL}/products/${productId}/variants`;
    const config = { headers: { Authorization: `Bearer ${token}` } };

    try {
      setSaving(true);
      setError("");

      if (isEdit) {
        await axios.put(`${baseUrl}/${variant?._id}`, formData, config);
      } else {
        await axios.post(baseUrl, formData, config);
      }

      setSaving(false);
      onSaved();
    } catch (err: unknown) {
      const message = axios.isAxiosError(err)
        ? err.response?.data?.message
        : undefined;
      setError(message || `Failed to ${isEdit ? "update" : "create"} variant.`);
      setSaving(false);
    }
  };

  return (
    <Modal
      show
      onHide={handleClose}
      centered
      scrollable
      fullscreen="sm-down"
      size="lg"
      backdrop="static"
      keyboard={!saving}
      className="variant-form-modal"
    >
      <Form onSubmit={handleSubmit} noValidate>
        <Modal.Header closeButton={!saving}>
          <Modal.Title>{isEdit ? "Edit Variant" : "Add Variant"}</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          {attributeKeys.length > 0 && (
            <section className="variant-form-section">
              <h6>Attributes</h6>
              <p>
                {attributeKeys.some((key) => key.required)
                  ? "Attributes marked * are used by this product's other variants. The rest are optional."
                  : "Choose any attributes that describe this variant."}
              </p>

              <Row className="g-3">
                {attributeKeys.map((key) => (
                  <Col xs={12} sm={6} lg={4} key={key.id}>
                    <Form.Group controlId={`variant-attr-${key.id}`}>
                      <Form.Label>
                        {key.name}{" "}
                        {key.required ? (
                          <span className="required-star">*</span>
                        ) : (
                          <span className="variant-form-optional">Optional</span>
                        )}
                      </Form.Label>
                      <Form.Select
                        value={selections[key.id] || ""}
                        onChange={(e) =>
                          handleOptionChange(key.id, e.target.value)
                        }
                        disabled={saving}
                      >
                        <option value="">
                          {key.required ? `Select ${key.name}` : "None"}
                        </option>
                        {key.options.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </Form.Select>
                    </Form.Group>
                  </Col>
                ))}
              </Row>
            </section>
          )}

          <section className="variant-form-section">
            <h6>Details</h6>

            <Row className="g-3">
              <Col xs={12}>
                <Form.Group controlId="variant-name">
                  <Form.Label>
                    Variant Name <span className="required-star">*</span>
                  </Form.Label>
                  <Form.Control
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setNameTouched(true);
                    }}
                    placeholder="e.g. Classic Tee - Red - M"
                    maxLength={200}
                    disabled={saving}
                  />
                </Form.Group>
              </Col>

              <Col xs={12} sm={4}>
                <Form.Group controlId="variant-sku">
                  <Form.Label>SKU</Form.Label>
                  <Form.Control
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="Stock keeping unit"
                    maxLength={100}
                    disabled={saving}
                  />
                </Form.Group>
              </Col>

              <Col xs={12} sm={4}>
                <Form.Group controlId="variant-barcode">
                  <Form.Label>Barcode</Form.Label>
                  <Form.Control
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    placeholder="EAN / UPC"
                    maxLength={100}
                    disabled={saving}
                  />
                </Form.Group>
              </Col>

              <Col xs={12} sm={4}>
                <Form.Group controlId="variant-status">
                  <Form.Label>Status</Form.Label>
                  <Form.Select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    disabled={saving}
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>
          </section>

          <section className="variant-form-section">
            <h6>Pricing &amp; Shipping</h6>

            <Row className="g-3">
              <Col xs={12}>
                <VariantPricing value={pricing} onChange={setEditedPricing} disabled={saving} />
              </Col>

              <Col xs={12} sm={6} lg={4}>
                <Form.Group controlId="variant-cost-price">
                  <Form.Label>Cost Price (AED)</Form.Label>
                  <Form.Control
                    type="number"
                    min={0}
                    step="0.01"
                    value={costPrice}
                    onChange={(e) => setCostPrice(e.target.value)}
                    placeholder="0.00"
                    disabled={saving}
                  />
                </Form.Group>
              </Col>



              <Col xs={12} sm={6} lg={4}>
                <Form.Group controlId="variant-weight">
                  <Form.Label>Weight</Form.Label>
                  <Form.Control
                    type="number"
                    min={0}
                    step="0.01"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    placeholder="0"
                    disabled={saving}
                  />
                </Form.Group>
              </Col>

              <Col xs={12} sm={6} lg={4}>
                <Form.Group controlId="variant-weight-unit">
                  <Form.Label>Weight Unit</Form.Label>
                  <Form.Select
                    value={weightUnit}
                    onChange={(e) => setWeightUnit(e.target.value)}
                    disabled={saving}
                  >
                    <option value="kg">Kilogram (kg)</option>
                    <option value="g">Gram (g)</option>
                    <option value="lb">Pound (lb)</option>
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>
          </section>

          <section className="variant-form-section">
            <div className="variant-form-section-head">
              <div>
                <h6>
                  Images{" "}
                  <span className="variant-form-optional">Optional</span>
                </h6>
                <p>
                  The first image is shown as the variant&apos;s cover. Up to{" "}
                  {MAX_IMAGES} images, {MAX_IMAGE_SIZE_MB} MB each.
                </p>
              </div>
              <span className="variant-form-count">
                {existingImages.length + newImages.length}/{MAX_IMAGES}
              </span>
            </div>

            <div className="variant-form-images">
              {existingImages.map((image, index) => (
                <div className="variant-form-thumb" key={image._id || image.url}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image.url} alt={image.alt || `Variant image ${index + 1}`} />
                  {index === 0 && <span className="variant-form-cover">Cover</span>}
                  <button
                    type="button"
                    className="variant-form-thumb-remove"
                    aria-label={`Remove image ${index + 1}`}
                    onClick={() =>
                      setExistingImages((images) =>
                        images.filter((_, imageIndex) => imageIndex !== index),
                      )
                    }
                    disabled={saving}
                  >
                    <FiX size={14} />
                  </button>
                </div>
              ))}

              {newImages.map((file, index) => (
                <div className="variant-form-thumb is-new" key={`${file.name}-${file.lastModified}-${index}`}>
                  <FilePreviewImage file={file} alt={file.name} />
                  {existingImages.length === 0 && index === 0 && (
                    <span className="variant-form-cover">Cover</span>
                  )}
                  <span className="variant-form-new-tag">New</span>
                  <button
                    type="button"
                    className="variant-form-thumb-remove"
                    aria-label={`Remove ${file.name}`}
                    onClick={() =>
                      setNewImages((images) =>
                        images.filter((_, imageIndex) => imageIndex !== index),
                      )
                    }
                    disabled={saving}
                  >
                    <FiX size={14} />
                  </button>
                </div>
              ))}

              {existingImages.length + newImages.length < MAX_IMAGES && (
                <label className={`variant-form-upload ${saving ? "is-disabled" : ""}`}>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImagesSelected}
                    disabled={saving}
                  />
                  <FiUploadCloud size={22} />
                  <span>Add images</span>
                </label>
              )}
            </div>

            {existingImages.length + newImages.length === 0 && (
              <p className="variant-form-hint">
                <FiImage size={13} /> No images yet.
              </p>
            )}
          </section>

          <section className="variant-form-section">
            <div className="variant-form-section-head">
              <div>
                <h6>Warehouse Stock</h6>
                <p>
                  {isEdit
                    ? "Update quantities per warehouse, add new locations or remove ones this variant is no longer stocked in."
                    : "Optionally assign starting stock to one or more warehouses."}
                </p>
              </div>
              <span className="variant-form-count">Total: {totalStock}</span>
            </div>

            {warehouseRows.length === 0 ? (
              <div className="variant-form-empty">No warehouse stock assigned.</div>
            ) : (
              <div className="variant-form-stock-list">
                {warehouseRows.map((row, index) => {
                  const takenByOtherRows = new Set(
                    warehouseRows
                      .filter((other) => other.key !== row.key)
                      .map((other) => other.warehouse),
                  );
                  const knownWarehouse = warehouses.some(
                    (warehouse) => warehouse._id === row.warehouse,
                  );

                  return (
                    <div className="variant-form-stock-row" key={row.key}>
                      <Form.Group controlId={`stock-warehouse-${row.key}`}>
                        <Form.Label>Warehouse</Form.Label>
                        <Form.Select
                          value={row.warehouse}
                          onChange={(e) =>
                            updateWarehouseRow(row.key, "warehouse", e.target.value)
                          }
                          disabled={saving}
                        >
                          <option value="">Select warehouse</option>
                          {row.warehouse && !knownWarehouse && (
                            <option value={row.warehouse}>
                              {row.warehouseName || "Current warehouse"}
                            </option>
                          )}
                          {warehouses.map((warehouse) => (
                            <option
                              key={warehouse._id}
                              value={warehouse._id}
                              disabled={takenByOtherRows.has(warehouse._id)}
                            >
                              {warehouse.name}
                              {warehouse.code ? ` (${warehouse.code})` : ""}
                            </option>
                          ))}
                        </Form.Select>
                      </Form.Group>

                      <Form.Group controlId={`stock-quantity-${row.key}`}>
                        <Form.Label>Quantity</Form.Label>
                        <Form.Control
                          type="number"
                          min={0}
                          step={1}
                          value={row.quantity}
                          onChange={(e) =>
                            updateWarehouseRow(row.key, "quantity", e.target.value)
                          }
                          placeholder="0"
                          disabled={saving}
                        />
                      </Form.Group>

                      <Form.Group controlId={`stock-cost-${row.key}`}>
                        <Form.Label>Unit Cost</Form.Label>
                        <Form.Control
                          type="number"
                          min={0}
                          step="0.01"
                          value={row.unitCost}
                          onChange={(e) =>
                            updateWarehouseRow(row.key, "unitCost", e.target.value)
                          }
                          placeholder="0.00"
                          disabled={saving}
                        />
                      </Form.Group>

                      <Form.Group controlId={`stock-reason-${row.key}`}>
                        <Form.Label>Reason</Form.Label>
                        <Form.Control
                          value={row.reason}
                          onChange={(e) =>
                            updateWarehouseRow(row.key, "reason", e.target.value)
                          }
                          placeholder="e.g. Restock"
                          maxLength={150}
                          disabled={saving}
                        />
                      </Form.Group>

                      <button
                        type="button"
                        className="variant-form-row-remove"
                        aria-label={`Remove warehouse row ${index + 1}`}
                        title="Remove warehouse"
                        onClick={() => removeWarehouseRow(row.key)}
                        disabled={saving}
                      >
                        <FiTrash2 size={15} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              className="variant-form-add-row"
              onClick={addWarehouseRow}
              disabled={saving || (warehouses.length > 0 && warehouseRows.length >= warehouses.length)}
            >
              <FiPlus size={15} /> Add warehouse
            </button>
          </section>

          {error && (
            <div className="variant-form-error" role="alert">
              {error}
            </div>
          )}
        </Modal.Body>

        <Modal.Footer>
          <CommonButton
            type="button"
            className="delete-role-cancel-btn"
            onClick={handleClose}
            disabled={saving}
          >
            Cancel
          </CommonButton>

          <CommonButton
            type="submit"
            className="variant-save-btn"
            disabled={saving}
          >
            {saving
              ? isEdit
                ? "Saving..."
                : "Adding..."
              : isEdit
                ? "Save Changes"
                : "Add Variant"}
          </CommonButton>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default VariantFormModal;
