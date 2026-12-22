
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Col, Container, Row, Spinner } from "react-bootstrap";
import { useParams } from "next/navigation";
import axios from "axios";
import { useDispatch, useSelector } from "react-redux";
import {
    FiBox,
    FiCheckCircle,
    FiEdit2,
    FiLayers,
    FiPackage,
    FiPlus,
    FiTag,
    FiTrash2,
    FiTruck,
    FiXCircle,
} from "react-icons/fi";

import Sidebar from "@/components/sidebar/Sidebar";
import CommonButton from "@/components/commonButton/CommonButton";
import type { AppDispatch, RootState } from "../../../redux/store";
import { getAttributes } from "../../../redux/slices/attributeSlice";
import { getwearhouse } from "../../../redux/slices/wearhouseSlice";
import { getproducts } from "../../../redux/slices/productSlice";
import VariantFormModal from "../../VariantFormModal";
import DeleteVariantModal from "../../DeleteVariantModal";
import {
    buildAttributeKeys,
    toEditableVariant,
    type EditableVariant,
} from "../../variantUtils";
import "../../../roles/userRolesStyle.css";
import "../../singleProductStyle.css";

const SingleProductDetails = () => {
    const params = useParams();
    const productId = params?.id as string;

    const dispatch = useDispatch<AppDispatch>();
    const token = useSelector((state: RootState) => state.auth.user?.token);
    const attributeState = useSelector((state: RootState) => state.attribute.attribute);
    const [product, setProduct] = useState<any>(null);
    const [variants, setVariants] = useState<any[]>([]);
    const [variantCount, setVariantCount] = useState(0);
    console.log(attributeState, variants, 'attributeState');

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [mainImageError, setMainImageError] = useState("");
    const [uploadingMainImage, setUploadingMainImage] = useState(false);
    const [freeDeliveryDraft, setFreeDeliveryDraft] = useState<boolean | null>(null);
    const [deliveryTypeDraft, setDeliveryTypeDraft] = useState<string | null>(null);
    const [savingDeliveryType, setSavingDeliveryType] = useState(false);
    const [deliveryTypeError, setDeliveryTypeError] = useState("");
    // Bumped after a variant is added, edited or deleted to re-fetch the product.
    const [reloadKey, setReloadKey] = useState(0);

    // `null` = closed, `{}` without _id = add mode, otherwise edit mode.
    const [variantFormTarget, setVariantFormTarget] = useState<EditableVariant | null>(null);
    const [variantToDelete, setVariantToDelete] = useState<{ _id: string; name?: string } | null>(null);

    useEffect(() => {
        if (!token) return;
        dispatch(getAttributes());
        dispatch(getwearhouse());
    }, [dispatch, token]);

    useEffect(() => {
        const getProductDetails = async () => {
            if (!productId) return;

            try {
                setLoading(true);
                setError("");

                const response = await axios.get(
                    `${process.env.NEXT_PUBLIC_API_URL}/products/${productId}`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                const data = response.data;

                setProduct(data?.product || null);
                setVariants(data?.variants || []);
                setVariantCount(data?.variantCount ?? data?.variants?.length ?? 0);
            } catch (error: any) {
                console.error("Error fetching product details:", error);

                setError(
                    error?.response?.data?.message ||
                        "Failed to fetch product details."
                );
            } finally {
                setLoading(false);
            }
        };

        getProductDetails();
    }, [productId, token, reloadKey]);

    const attributeKeys = useMemo(
        () => {
            const keys = buildAttributeKeys(variants, Array.isArray(attributeState) ? attributeState : []);
            return keys;
        },
        [variants, attributeState]
    );
    console.log(attributeKeys,'attributeKeysattributeKeys')
    const editableVariants = useMemo(() => variants.map(toEditableVariant), [variants]);
    const mainProductImage = useMemo(() => {
        const sortedImages = Array.isArray(product?.images)
            ? [...product.images].sort(
                (a: any, b: any) => (a?.sortOrder ?? 0) - (b?.sortOrder ?? 0)
            )
            : [];
        return sortedImages[0] || null;
    }, [product]);
    const variantImages = useMemo(() => {
        if (!Array.isArray(variants)) return [];

        const images = variants.flatMap((variant: any) =>
            Array.isArray(variant?.images)
                ? variant.images.map((image: any) => ({
                    ...image,
                    variantName: variant?.name || "Variant",
                }))
                : []
        );

        const seen = new Set<string>();
        return images.filter((image: any) => {
            const key = String(image?.url || "");
            if (!key || seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    }, [variants]);
    const freeDelivery = freeDeliveryDraft ?? (product?.freeDelivery === true);
    const currentDeliveryType = product?.deliveryType === "EXPRESS" ? "EXPRESS" : "NORMAL";
    const selectedDeliveryType = deliveryTypeDraft ?? currentDeliveryType;

    // Variant changes can alter product-level data (e.g. variant counts), so refresh the list too.
    const reloadProduct = () => {
        setReloadKey((key) => key + 1);
        dispatch(getproducts());
    };

    const renderAddVariantButton = () => (
        <CommonButton
            type="button"
            className="variant-add-btn"
            onClick={() => setVariantFormTarget({ attributes: [] })}
            leftIcon={<FiPlus size={16} />}
        >
            Add Variant
        </CommonButton>
    );

    const handleMainImageChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = event.target.files?.[0];
        event.target.value = "";

        if (!selectedFile) return;

        if (!["image/png", "image/jpeg", "image/jpg"].includes(selectedFile.type)) {
            setMainImageError("Only PNG, JPG or JPEG files are allowed.");
            return;
        }

        try {
            setUploadingMainImage(true);
            setMainImageError("");

            const formData = new FormData();
            formData.append("product", JSON.stringify({ images: [] }));
            formData.append("images", selectedFile);

            await axios.put(
                `${process.env.NEXT_PUBLIC_API_URL}/products/${productId}`,
                formData,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            reloadProduct();
        } catch (uploadError: any) {
            setMainImageError(
                uploadError?.response?.data?.message ||
                    "Failed to update product image."
            );
        } finally {
            setUploadingMainImage(false);
        }
    };

    const handleDeliveryTypeUpdate = async () => {
        if (!token || !productId) return;

        try {
            setSavingDeliveryType(true);
            setDeliveryTypeError("");

            await axios.put(
                `${process.env.NEXT_PUBLIC_API_URL}/products/${productId}`,
                { deliveryType: selectedDeliveryType, freeDelivery },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            setDeliveryTypeDraft(null);
            setFreeDeliveryDraft(null);
            reloadProduct();
        } catch (updateError: any) {
            setDeliveryTypeError(
                updateError?.response?.data?.message ||
                    "Failed to update delivery type."
            );
        } finally {
            setSavingDeliveryType(false);
        }
    };

    const getStatusClass = (status: string) => {
        switch (status?.toUpperCase()) {
            case "ACTIVE":
            case "IN_STOCK":
                return "status-badge status-active";

            case "INACTIVE":
            case "OUT_OF_STOCK":
                return "status-badge status-inactive";

            default:
                return "status-badge";
        }
    };

    // `attribute` and `option` may be populated objects or plain ids/strings depending on the API.
    const getDisplayText = (value: any): string => {
        if (value == null) return "";
        if (typeof value === "string" || typeof value === "number") {
            return String(value);
        }
        return value.label || value.name || value.value || "";
    };

    const getVariantAttributes = (variant: any) => {
        if (!variant?.attributes?.length) {
            return null;
        }

        return variant.attributes.map((attribute: any, index: number) => {
            const attributeName =
                typeof attribute?.attribute === "object"
                    ? getDisplayText(attribute.attribute)
                    : "";
            const optionLabel =
                getDisplayText(attribute?.displayValue) ||
                getDisplayText(attribute?.option) ||
                "Option";

            return (
                <span
                    className="variant-attribute-badge"
                    key={attribute?._id || attribute?.option?._id || index}
                >
                    {attributeName ? `${attributeName}: ${optionLabel}` : optionLabel}
                </span>
            );
        });
    };

    if (loading && !product) {
        return (
            <Container fluid className="p-0">
                <Row className="g-0">
                    <Col md={2} lg={2} className="p-0">
                        <Sidebar />
                    </Col>

                    <Col md={10} lg={10} className="p-0">
                        <div className="user-roles-content mt-3">
                            <div className="product-loading">
                                <Spinner animation="border" />
                            </div>
                        </div>
                    </Col>
                </Row>
            </Container>
        );
    }

    if (error && !product) {
        return (
            <Container fluid className="p-0">
                <Row className="g-0">
                    <Col md={2} lg={2} className="p-0">
                        <Sidebar />
                    </Col>

                    <Col md={10} lg={10} className="p-0">
                        <div className="user-roles-content mt-3">
                            <div className="product-error">
                                <FiXCircle size={22} />
                                <span>{error}</span>
                            </div>
                        </div>
                    </Col>
                </Row>
            </Container>
        );
    }

    return (
        <Container fluid className="p-0">
            <Row className="g-0">
                {/* Sidebar */}
                <Col md={2} lg={2} className="p-0">
                    <Sidebar />
                </Col>

                {/* Main Content */}
                <Col md={10} lg={10} className="p-0">
                    <div className="user-roles-content mt-3">
                        <div className="single-product-page">
                            {/* Header */}
                            <div className="product-page-header">
                                <div>
                                    <div className="product-header-label">
                                        <FiBox size={18} />
                                        Product Management
                                    </div>

                                    <h1>{product?.name || "Product Details"}</h1>

                                    <p>
                                        View product information, pricing,
                                        variants, images and inventory.
                                    </p>
                                </div>

                                <div className="product-header-count">
                                    <span>Variants</span>
                                    <strong>{variantCount}</strong>
                                </div>
                            </div>

                            {/* Product Overview */}
                            {product && (
                                <>
                                    <div className="product-overview-card">
                                        <div className="product-overview-top">
                                            <div className="product-main-info">
                                                <div className="product-icon">
                                                    <FiPackage size={30} />
                                                </div>

                                                <div>
                                                    <h2>{product?.name || "-"}</h2>

                                                    <p className="product-slug">
                                                        /{product?.slug || "-"}
                                                    </p>

                                                    <div className="product-badges">
                                                        <span
                                                            className={getStatusClass(
                                                                product?.status
                                                            )}
                                                        >
                                                            <FiCheckCircle
                                                                size={14}
                                                            />
                                                            {product?.status ||
                                                                "UNKNOWN"}
                                                        </span>

                                                        {product?.isFeatured && (
                                                            <span className="featured-badge">
                                                                Featured
                                                            </span>
                                                        )}

                                                        {product?.hasVariants && (
                                                            <span className="variant-count-badge">
                                                                <FiLayers
                                                                    size={14}
                                                                />
                                                                {variantCount}{" "}
                                                                Variant
                                                                {variantCount !==
                                                                1
                                                                    ? "s"
                                                                    : ""}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="product-info-grid">
                                            <div className="product-info-item">
                                                <span className="info-label">
                                                    <FiTag size={15} />
                                                    Brand
                                                </span>
                                                <strong>
                                                    {product?.brand?.name ||
                                                        "-"}
                                                </strong>
                                            </div>

                                            <div className="product-info-item">
                                                <span className="info-label">
                                                    <FiLayers size={15} />
                                                    Category
                                                </span>

                                                <strong>
                                                    {product?.categories
                                                        ?.length > 0
                                                        ? product.categories
                                                              .map(
                                                                  (
                                                                      category: any
                                                                  ) =>
                                                                      category?.name
                                                              )
                                                              .filter(Boolean)
                                                              .join(", ")
                                                        : "-"}
                                                </strong>
                                            </div>

                                            <div className="product-info-item">
                                                <span className="info-label">
                                                    <FiCheckCircle size={15} />
                                                    Status
                                                </span>

                                                <strong>
                                                    {product?.status || "-"}
                                                </strong>
                                            </div>

                                            <div className="product-info-item">
                                                <span className="info-label">
                                                    <FiLayers size={15} />
                                                    Has Variants
                                                </span>

                                                <strong>
                                                    {variantCount > 0
                                                        ? `${variantCount} Variant${variantCount !== 1 ? "s" : ""}`
                                                        : "No"}
                                                </strong>
                                            </div>

                                            <div className="product-info-item">
                                                <span className="info-label">
                                                    <FiTruck size={15} />
                                                    Delivery Type
                                                </span>
                                                <strong>
                                                    {product?.deliveryType === "EXPRESS"
                                                        ? "Express"
                                                        : "Normal"}
                                                </strong>
                                            </div>
                                        </div>

                                        <div className="delivery-type-editor">
                                            <label htmlFor="product-delivery-type">
                                                Delivery type
                                            </label>
                                            <label>
                                                <input type="checkbox" checked={freeDelivery}
                                                    disabled={savingDeliveryType}
                                                    onChange={(event) => setFreeDeliveryDraft(event.target.checked)} />{" "}
                                                Free delivery
                                            </label>
                                            <div className="delivery-type-editor-row">
                                                <select
                                                    id="product-delivery-type"
                                                    value={selectedDeliveryType}
                                                    onChange={(event) =>
                                                        setDeliveryTypeDraft(event.target.value)
                                                    }
                                                    disabled={savingDeliveryType}
                                                >
                                                    <option value="NORMAL">Normal</option>
                                                    <option value="EXPRESS">Express</option>
                                                </select>
                                                <button
                                                    type="button"
                                                    className="delivery-type-save-btn"
                                                    onClick={handleDeliveryTypeUpdate}
                                                    disabled={
                                                        savingDeliveryType ||
                                                        (selectedDeliveryType === currentDeliveryType && freeDelivery === (product?.freeDelivery === true))
                                                    }
                                                >
                                                    {savingDeliveryType ? "Saving..." : "Save"}
                                                </button>
                                            </div>
                                            {deliveryTypeError && (
                                                <p className="delivery-type-error" role="alert">
                                                    {deliveryTypeError}
                                                </p>
                                            )}
                                        </div>

                                        <div className="product-description-section">
                                            <div>
                                                <span className="description-label">
                                                    Description
                                                </span>
                                                <p>
                                                    {product?.description ||
                                                        "No description available."}
                                                </p>
                                            </div>

                                            <div>
                                                <span className="description-label">
                                                    Short Description
                                                </span>
                                                <p>
                                                    {product?.shortDescription ||
                                                        "No short description available."}
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="product-images-showcase">
                                        <div className="section-heading">
                                            <div>
                                                <h3>Product Images</h3>
                                                <p>Main product image with variant images below.</p>
                                            </div>
                                        </div>

                                        <div className="main-product-image-wrap">
                                            {mainProductImage?.url ? (
                                                <div className="main-product-image-card">
                                                    <img
                                                        src={mainProductImage.url}
                                                        alt={mainProductImage?.alt || product?.name || "Product image"}
                                                        loading="lazy"
                                                    />
                                                    <div className="image-overlay">
                                                        <span>Main Product Image</span>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="no-variant-images">
                                                    <FiPackage size={25} />
                                                    <span>No product image available</span>
                                                </div>
                                            )}
                                        </div>
                                        <div className="main-product-image-actions">
                                            <label className="main-image-upload-btn">
                                                <input
                                                    type="file"
                                                    accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                                                    onChange={handleMainImageChange}
                                                    disabled={uploadingMainImage}
                                                />
                                                {uploadingMainImage ? "Updating..." : "Change Main Image"}
                                            </label>
                                            {mainImageError && (
                                                <p className="main-image-error" role="alert">
                                                    {mainImageError}
                                                </p>
                                            )}
                                        </div>

                                        <div className="variant-images-showcase">
                                            <div className="variant-section-title">
                                                <FiLayers size={17} />
                                                <span>Variant Images</span>
                                            </div>

                                            {variantImages.length > 0 ? (
                                                <div className="variant-images-grid">
                                                    {variantImages.map((image: any, index: number) => (
                                                        <div
                                                            className="variant-image-card"
                                                            key={`${image?.url}-${index}`}
                                                        >
                                                            <img
                                                                src={image?.url}
                                                                alt={image?.alt || image?.variantName || "Variant image"}
                                                                loading="lazy"
                                                            />

                                                            <div className="image-overlay">
                                                                <span>{image?.variantName || `Variant ${index + 1}`}</span>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : (
                                                <div className="no-variant-images">
                                                    <FiPackage size={25} />
                                                    <span>No variant images available</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Product Variants */}
                                    {variants?.length > 0 ? (
                                        <div className="variants-section">
                                            <div className="section-heading">
                                                <div>
                                                    <h3>
                                                        Product Variants
                                                    </h3>
                                                    <p>
                                                        Manage variant
                                                        information, images,
                                                        pricing and stock.
                                                    </p>
                                                </div>

                                                <div className="section-heading-actions">
                                                    <span className="section-count">
                                                        {variantCount}{" "}
                                                        {variantCount === 1
                                                            ? "Variant"
                                                            : "Variants"}
                                                    </span>
                                                    {renderAddVariantButton()}
                                                </div>
                                            </div>

                                            <div className="variants-list">
                                                {variants.map(
                                                    (
                                                        variant: any,
                                                        variantIndex: number
                                                    ) => (
                                                        <div
                                                            key={
                                                                variant?._id ||
                                                                variantIndex
                                                            }
                                                            className="variant-card"
                                                        >
                                                            {/* Variant Header */}
                                                            <div className="variant-header">
                                                                <div>
                                                                    <div className="variant-number">
                                                                        Variant #
                                                                        {variantIndex +
                                                                            1}
                                                                    </div>

                                                                    <h4>
                                                                        {variant?.name ||
                                                                            "-"}
                                                                    </h4>

                                                                    <div className="variant-attributes">
                                                                        {getVariantAttributes(
                                                                            variant
                                                                        )}
                                                                    </div>
                                                                </div>

                                                                <div className="variant-header-actions">
                                                                    <span
                                                                        className={getStatusClass(
                                                                            variant?.status
                                                                        )}
                                                                    >
                                                                        <FiCheckCircle
                                                                            size={
                                                                                14
                                                                            }
                                                                        />
                                                                        {variant?.status ||
                                                                            "UNKNOWN"}
                                                                    </span>

                                                                    <button
                                                                        type="button"
                                                                        className="variant-icon-btn"
                                                                        title="Edit variant"
                                                                        aria-label={`Edit ${variant?.name || `variant ${variantIndex + 1}`}`}
                                                                        onClick={() =>
                                                                            setVariantFormTarget(
                                                                                editableVariants[variantIndex]
                                                                            )
                                                                        }
                                                                    >
                                                                        <FiEdit2 size={15} />
                                                                    </button>

                                                                    <button
                                                                        type="button"
                                                                        className="variant-icon-btn is-danger"
                                                                        title="Delete variant"
                                                                        aria-label={`Delete ${variant?.name || `variant ${variantIndex + 1}`}`}
                                                                        disabled={!variant?._id}
                                                                        onClick={() =>
                                                                            setVariantToDelete({
                                                                                _id: variant._id,
                                                                                name: variant?.name,
                                                                            })
                                                                        }
                                                                    >
                                                                        <FiTrash2 size={15} />
                                                                    </button>
                                                                </div>
                                                            </div>

                                                            {/* Variant Content */}
                                                            <div className="variant-content">
                                                                {/* Images */}
                                                                <div className="variant-images-section">
                                                                    <div className="variant-section-title">
                                                                        <FiPackage
                                                                            size={
                                                                                17
                                                                            }
                                                                        />
                                                                        <span>
                                                                            Variant
                                                                            Images
                                                                        </span>
                                                                    </div>

                                                                    {variant
                                                                        ?.images
                                                                        ?.length >
                                                                    0 ? (
                                                                        <div className="variant-images-grid">
                                                                            {[
                                                                                ...variant.images,
                                                                            ]
                                                                                .sort(
                                                                                    (
                                                                                        a: any,
                                                                                        b: any
                                                                                    ) =>
                                                                                        (a?.sortOrder ??
                                                                                            0) -
                                                                                        (b?.sortOrder ??
                                                                                            0)
                                                                                )
                                                                                .map(
                                                                                    (
                                                                                        image: any,
                                                                                        imageIndex: number
                                                                                    ) => (
                                                                                        <div
                                                                                            className="variant-image-card"
                                                                                            key={`${image?.url}-${imageIndex}`}
                                                                                        >
                                                                                            <img
                                                                                                src={
                                                                                                    image?.url
                                                                                                }
                                                                                                alt={
                                                                                                    image?.alt ||
                                                                                                    variant?.name ||
                                                                                                    "Variant image"
                                                                                                }
                                                                                                loading="lazy"
                                                                                            />

                                                                                            <div className="image-overlay">
                                                                                                <span>
                                                                                                    Image{" "}
                                                                                                    {imageIndex +
                                                                                                        1}
                                                                                                </span>
                                                                                            </div>
                                                                                        </div>
                                                                                    )
                                                                                )}
                                                                        </div>
                                                                    ) : (
                                                                        <div className="no-variant-images">
                                                                            <FiPackage
                                                                                size={
                                                                                    25
                                                                                }
                                                                            />
                                                                            <span>
                                                                                No
                                                                                variant
                                                                                images
                                                                                available
                                                                            </span>
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                {/* Variant Details */}
                                                                <div className="variant-details-section">
                                                                    <div className="variant-section-title">
                                                                        <FiTag
                                                                            size={
                                                                                17
                                                                            }
                                                                        />
                                                                        <span>
                                                                            Variant
                                                                            Details
                                                                        </span>
                                                                    </div>

                                                                    <div className="variant-details-grid">
                                                                        <div className="variant-detail-box">
                                                                            <span>
                                                                                SKU
                                                                            </span>
                                                                            <strong>
                                                                                {
                                                                                    variant?.sku
                                                                                }
                                                                            </strong>
                                                                        </div>

                                                                        <div className="variant-detail-box">
                                                                            <span>
                                                                                Barcode
                                                                            </span>
                                                                            <strong>
                                                                                {variant?.barcode ||
                                                                                    "-"}
                                                                            </strong>
                                                                        </div>

                                                                        <div className="variant-detail-box price-box">
                                                                            <span>
                                                                                Cost
                                                                                Price
                                                                            </span>
                                                                            <strong>
                                                                                AED{" "}
                                                                                {variant?.costPrice ??
                                                                                    "-"}
                                                                            </strong>
                                                                        </div>

                                                                        <div className="variant-detail-box price-box selling-price">
                                                                            <span>
                                                                                Selling
                                                                                Price
                                                                            </span>
                                                                            <strong>
                                                                                AED{" "}
                                                                                {variant?.sellingPrice ??
                                                                                    "-"}
                                                                            </strong>
                                                                        </div>

                                                                        <div className="variant-detail-box">
                                                                            <span>
                                                                                Compare
                                                                                At
                                                                            </span>
                                                                            <strong>
                                                                                AED{" "}
                                                                                {variant?.compareAtPrice ??
                                                                                    "-"}
                                                                            </strong>
                                                                        </div>

                                                                        <div className="variant-detail-box">
                                                                            <span>
                                                                                <FiTruck
                                                                                    size={
                                                                                        14
                                                                                    }
                                                                                />{" "}
                                                                                Weight
                                                                            </span>
                                                                            <strong>
                                                                                {variant?.weight ??
                                                                                    "-"}{" "}
                                                                                {variant?.weightUnit ||
                                                                                    ""}
                                                                            </strong>
                                                                        </div>
                                                                    </div>
                                                                </div>

                                                                {/* Stock */}
                                                                <div className="variant-stock-section">
                                                                    <div className="variant-section-title">
                                                                        <FiTruck
                                                                            size={
                                                                                17
                                                                            }
                                                                        />
                                                                        <span>
                                                                            Inventory
                                                                        </span>
                                                                    </div>

                                                                    <div className="stock-summary">
                                                                        <div className="stock-main">
                                                                            <span>
                                                                                Total
                                                                                Available
                                                                            </span>
                                                                            <strong>
                                                                                {variant
                                                                                    ?.stock
                                                                                    ?.totalAvailable ??
                                                                                    0}
                                                                            </strong>
                                                                        </div>

                                                                        <div
                                                                            className={getStatusClass(
                                                                                variant
                                                                                    ?.stock
                                                                                    ?.status
                                                                            )}
                                                                        >
                                                                            {variant
                                                                                ?.stock
                                                                                ?.status ||
                                                                                "NO STOCK"}
                                                                        </div>
                                                                    </div>

                                                                    {variant
                                                                        ?.stock
                                                                        ?.warehouses
                                                                        ?.length >
                                                                        0 && (
                                                                        <div className="warehouse-table-wrapper">
                                                                            <table className="warehouse-table">
                                                                                <thead>
                                                                                    <tr>
                                                                                        <th>
                                                                                            Warehouse
                                                                                        </th>
                                                                                        <th>
                                                                                            Code
                                                                                        </th>
                                                                                        <th>
                                                                                            Quantity
                                                                                        </th>
                                                                                        <th>
                                                                                            Available
                                                                                        </th>
                                                                                        <th>
                                                                                            Reserved
                                                                                        </th>
                                                                                        <th>
                                                                                            Status
                                                                                        </th>
                                                                                    </tr>
                                                                                </thead>

                                                                                <tbody>
                                                                                    {variant.stock.warehouses.map(
                                                                                        (
                                                                                            warehouse: any,
                                                                                            index: number
                                                                                        ) => (
                                                                                            <tr
                                                                                                key={
                                                                                                    warehouse?.warehouseId ||
                                                                                                    index
                                                                                                }
                                                                                            >
                                                                                                <td>
                                                                                                    <strong>
                                                                                                        {
                                                                                                            warehouse?.warehouseName
                                                                                                        }
                                                                                                    </strong>
                                                                                                </td>

                                                                                                <td>
                                                                                                    {
                                                                                                        warehouse?.warehouseCode
                                                                                                    }
                                                                                                </td>

                                                                                                <td>
                                                                                                    {
                                                                                                        warehouse?.quantity
                                                                                                    }
                                                                                                </td>

                                                                                                <td className="available-stock">
                                                                                                    {
                                                                                                        warehouse?.availableQuantity
                                                                                                    }
                                                                                                </td>

                                                                                                <td>
                                                                                                    {
                                                                                                        warehouse?.reservedQuantity ??
                                                                                                        0
                                                                                                    }
                                                                                                </td>

                                                                                                <td>
                                                                                                    <span
                                                                                                        className={
                                                                                                            warehouse?.inStock
                                                                                                                ? "warehouse-status in-stock"
                                                                                                                : "warehouse-status out-stock"
                                                                                                        }
                                                                                                    >
                                                                                                        {warehouse?.inStock
                                                                                                            ? "In Stock"
                                                                                                            : "Out of Stock"}
                                                                                                    </span>
                                                                                                </td>
                                                                                            </tr>
                                                                                        )
                                                                                    )}
                                                                                </tbody>
                                                                            </table>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )
                                                )}
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="empty-variants">
                                            <FiLayers size={32} />
                                            <h4>No Product Variants</h4>
                                            <p>
                                                This product does not have any
                                                variants configured.
                                            </p>
                                            <div className="mt-3">
                                                {renderAddVariantButton()}
                                            </div>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </Col>
            </Row>

            {variantFormTarget && (
                <VariantFormModal
                    key={variantFormTarget._id || "new"}
                    productId={productId}
                    productName={product?.name}
                    attributeKeys={attributeKeys}
                    existingVariants={editableVariants}
                    variant={variantFormTarget._id ? variantFormTarget : undefined}
                    onClose={() => setVariantFormTarget(null)}
                    onSaved={() => {
                        setVariantFormTarget(null);
                        reloadProduct();
                    }}
                />
            )}

            {variantToDelete && (
                <DeleteVariantModal
                    productId={productId}
                    variantId={variantToDelete._id}
                    variantName={variantToDelete.name}
                    onClose={() => setVariantToDelete(null)}
                    onDeleted={() => {
                        setVariantToDelete(null);
                        reloadProduct();
                    }}
                />
            )}
        </Container>
    );
};

export default SingleProductDetails;