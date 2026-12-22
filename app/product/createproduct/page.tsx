/* eslint-disable @typescript-eslint/no-explicit-any */

"use client";

import VariantPricing from "../VariantPricing";
import { calculatePrice, priceDraft, saleSchedule, type PriceDraft } from "../pricing";
import React, {
    ChangeEvent,
    useEffect,
    useMemo,
    useState,
} from "react";
import { Col, Container, Row } from "react-bootstrap";
import Select from "react-select";
import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    FiAlertCircle,
    FiArrowLeft,
    FiBox,
    FiCheck,
    FiCheckCircle,
    FiClipboard,
    FiFolder,
    FiImage,
    FiLayers,
    FiPlus,
    FiSliders,
    FiTrash2,
    FiUploadCloud,
    FiX,
} from "react-icons/fi";
import { useDispatch, useSelector } from "react-redux";

import Sidebar from "@/components/sidebar/Sidebar";
import CommonButton from "@/components/commonButton/CommonButton";
import CommonInputField from "@/components/commonInputField/CommonInputField";
import FilePreviewImage from "../FilePreviewImage";
import { useCollections } from "../collections/collectionsApi";
import type { AppDispatch } from "../../redux/store";
import { getCategories } from "../../redux/slices/categorySlice";
import { getbrands } from "../../redux/slices/brandsSlice";
import { getAttributes } from "../../redux/slices/attributeSlice";
import { getwearhouse } from "../../redux/slices/wearhouseSlice";
import { getproducts } from "../../redux/slices/productSlice";

import "../../roles/userRolesStyle.css";
import "../createProduct.css";

interface SelectOption {
    value: string;
    label: string;
}

const DELIVERY_TYPE_OPTIONS: SelectOption[] = [
    { value: "NORMAL", label: "Normal" },
    { value: "EXPRESS", label: "Express" },
];

interface AttributeOption {
    _id?: string;
    id?: string;
    name?: string;
    value?: string;
}

interface Attribute {
    _id?: string;
    id?: string;
    name: string;
    options?: AttributeOption[] | string[];
}

interface Warehouse {
    _id?: string;
    id?: string;
    name: string;
    code?: string;
}

interface VariantAttribute {
    attribute: string;
    option: string;
}

interface VariantWarehouse {
    warehouse: string;
    quantity: number;
    unitCost: number;
    reason: string;
}

interface ProductVariant {
    id?: string;

    sku: string;
    barcode: string;
    name: string;

    attributes: VariantAttribute[];

    pricing: PriceDraft;
    costPrice: number;

    weight: number;
    weightUnit: string;
    status: string;

    warehouses: VariantWarehouse[];

    variantImages: File[];

    /**
     * Frontend-only flag.
     * Automatically generated variants = false
     * Manually added variants = true
     */
    isManual?: boolean;
}

interface FormFieldErrors {
    name?: string;
    brand?: string;
    category?: string;
    collection?: string;
    description?: string;
    images?: string;
}

interface RootState {
    category: {
        category: any;
    };

    attribute: {
        attribute: any;
    };

    wearhouse: {
        wearhouse: any;
    };

    brands: {
        brands: any;
    };

    auth?: {
        user?: {
            token?: string;
        };
    };
}

const CreateProduct = () => {
    const { category } = useSelector(
        (state: RootState) => state.category
    );

    const { attribute } = useSelector(
        (state: RootState) => state.attribute
    );

    const { wearhouse } = useSelector(
        (state: RootState) => state.wearhouse
    );

    const { brands } = useSelector(
        (state: RootState) => state.brands
    );

    const token = useSelector(
        (state: RootState) => state.auth?.user?.token
    );

    const dispatch = useDispatch<AppDispatch>();
    const router = useRouter();

    // The page can be opened directly, so load the dropdown data it depends on.
    useEffect(() => {
        if (!token) return;

        dispatch(getCategories());
        dispatch(getbrands());
        dispatch(getAttributes());
        dispatch(getwearhouse());
    }, [dispatch, token]);

    const [formError, setFormError] = useState("");
    const [fieldErrors, setFieldErrors] = useState<FormFieldErrors>({});

    const showError = (message: string) => {
        setFormError(message);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    // ---------------------------------------------------------
    // Product
    // ---------------------------------------------------------

    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [shortDescription, setShortDescription] = useState("");

    const [selectedBrand, setSelectedBrand] =
        useState<SelectOption | null>(null);

    const [selectedCategories, setSelectedCategories] =
        useState<SelectOption[]>([]);

    const [freeDelivery, setFreeDelivery] = useState(false);
    const [isFeatured, setIsFeatured] = useState(false);
    const [selectedCollection, setSelectedCollection] =
        useState<SelectOption | null>(null);

    const [status, setStatus] = useState<SelectOption>({
        value: "ACTIVE",
        label: "Active",
    });
    const [deliveryType, setDeliveryType] = useState<SelectOption>(
        DELIVERY_TYPE_OPTIONS[0]
    );

    const [images, setImages] = useState<File[]>([]);

    // ---------------------------------------------------------
    // Attributes
    // ---------------------------------------------------------

    const [selectedAttributes, setSelectedAttributes] =
        useState<SelectOption[]>([]);

    const [selectedAttributeOptions, setSelectedAttributeOptions] =
        useState<Record<string, SelectOption[]>>({});

    // ---------------------------------------------------------
    // Variants
    // ---------------------------------------------------------

    const [variants, setVariants] = useState<ProductVariant[]>([]);

    const [submitting, setSubmitting] = useState(false);
    const [variantModalMessage, setVariantModalMessage] = useState("");
    const [pendingAttributeDelete, setPendingAttributeDelete] = useState<{
        id: string;
        label: string;
    } | null>(null);
    const {
        collections: availableCollections,
        loading: collectionsLoading,
        error: collectionsError,
    } = useCollections();

    const updateFieldError = (
        field: keyof FormFieldErrors,
        message?: string
    ) => {
        setFieldErrors((previous) => ({
            ...previous,
            [field]: message,
        }));
    };

    // ---------------------------------------------------------
    // Normalize Redux data
    // ---------------------------------------------------------

    const categoryList = useMemo(() => {
        if (Array.isArray(category)) return category;

        if (Array.isArray(category?.data)) {
            return category.data;
        }

        if (Array.isArray(category?.categories)) {
            return category.categories;
        }

        return [];
    }, [category]);

    const attributeList = useMemo(() => {
        if (Array.isArray(attribute)) return attribute;

        if (Array.isArray(attribute?.data)) {
            return attribute.data;
        }

        if (Array.isArray(attribute?.attributes)) {
            return attribute.attributes;
        }

        return [];
    }, [attribute]);

    const warehouseList = useMemo(() => {
        if (Array.isArray(wearhouse)) return wearhouse;

        if (Array.isArray(wearhouse?.data)) {
            return wearhouse.data;
        }

        if (Array.isArray(wearhouse?.warehouses)) {
            return wearhouse.warehouses;
        }

        return [];
    }, [wearhouse]);

    const brandList = useMemo(() => {
        if (Array.isArray(brands)) return brands;

        if (Array.isArray(brands?.data)) {
            return brands.data;
        }

        if (Array.isArray(brands?.brands)) {
            return brands.brands;
        }

        return [];
    }, [brands]);

    // ---------------------------------------------------------
    // Select options
    // ---------------------------------------------------------

    const categoryOptions: SelectOption[] = useMemo(() => {
        return categoryList.map((item: any) => ({
            value: item?._id || item?.id,
            label: item?.name || "Unnamed Category",
        }));
    }, [categoryList]);

    const brandOptions: SelectOption[] = useMemo(() => {
        return brandList.map((item: any) => ({
            value: item?._id || item?.id,
            label: item?.name || "Unnamed Brand",
        }));
    }, [brandList]);

    const attributeOptions: SelectOption[] = useMemo(() => {
        return attributeList.map((item: Attribute) => ({
            value: item?._id || item?.id || "",
            label: item?.name || "Unnamed Attribute",
        }));
    }, [attributeList]);

    const warehouseOptions: SelectOption[] = useMemo(() => {
        return warehouseList.map((item: Warehouse) => ({
            value: item?._id || item?.id || "",
            label: item?.code
                ? `${item.name} (${item.code})`
                : item.name,
        }));
    }, [warehouseList]);

    const collectionOptions: SelectOption[] = useMemo(
        () =>
            availableCollections.map((collection) => ({
                value: collection._id,
                label: collection.name,
            })),
        [availableCollections]
    );

    // ---------------------------------------------------------
    // Get attribute options
    // ---------------------------------------------------------

    const getAttributeOptions = (
        attributeId: string
    ): SelectOption[] => {
        const selectedAttribute = attributeList.find(
            (item: Attribute) =>
                (item?._id || item?.id) === attributeId
        );

        if (!selectedAttribute?.options) {
            return [];
        }

        return selectedAttribute.options.map(
            (option: AttributeOption | string, index: number) => {
                if (typeof option === "string") {
                    return {
                        value: option,
                        label: option,
                    };
                }

                const value =
                    option?._id ||
                    option?.id ||
                    option?.value ||
                    `option-${index}`;

                const label =
                    option?.name ||
                    option?.value ||
                    `Option ${index + 1}`;

                return {
                    value,
                    label,
                };
            }
        );
    };

    // ---------------------------------------------------------
    // Attribute selection
    // ---------------------------------------------------------

    const handleAttributesChange = (
        selected: readonly SelectOption[] | null
    ) => {
        const newAttributes = selected
            ? [...selected]
            : [];

        const updatedOptions: Record<string, SelectOption[]> = {};

        newAttributes.forEach((item) => {
            updatedOptions[item.value] =
                selectedAttributeOptions[item.value] || [];
        });

        setSelectedAttributes(newAttributes);
        setSelectedAttributeOptions(updatedOptions);
        setPendingAttributeDelete(null);
    };

    const handleAttributeOptionsChange = (
        attributeId: string,
        selected: readonly SelectOption[] | null
    ) => {
        const updatedOptions = {
            ...selectedAttributeOptions,
            [attributeId]: selected
                ? [...selected]
                : [],
        };

        setSelectedAttributeOptions(updatedOptions);
    };

    const handleConfirmAttributeDelete = () => {
        if (!pendingAttributeDelete) return;
        const attributeId = pendingAttributeDelete.id;

        setSelectedAttributes((previous) =>
            previous.filter((attribute) => attribute.value !== attributeId)
        );
        setSelectedAttributeOptions((previous) => {
            const nextOptions = { ...previous };
            delete nextOptions[attributeId];
            return nextOptions;
        });
        setPendingAttributeDelete(null);
    };

    // ---------------------------------------------------------
    // Empty manual variant
    // ---------------------------------------------------------

    const createEmptyVariant = (): ProductVariant => ({
        id: `manual-${Date.now()}-${Math.random()
            .toString(36)
            .substring(2, 8)}`,

        sku: "",
        barcode: "",

        name: name
            ? `${name} - New Variant`
            : "New Product Variant",

        attributes: [],

        pricing: priceDraft(),
        costPrice: 0,

        weight: 0,
        weightUnit: "kg",

        status: "ACTIVE",

        warehouses: [],

        variantImages: [],

        isManual: true,
    });

    // ---------------------------------------------------------
    // Add manual product variant
    // ---------------------------------------------------------

    const handleAddProductVariant = () => {
        const newVariant = createEmptyVariant();

        setVariants((previous) => [
            ...previous,
            newVariant,
        ]);
    };

    // ---------------------------------------------------------
    // Update variant
    // ---------------------------------------------------------

    const updateVariant = (
        variantIndex: number,
        field: keyof ProductVariant,
        value: any
    ) => {
        setVariants((previous) =>
            previous.map((variant, index) =>
                index === variantIndex
                    ? {
                        ...variant,
                        [field]: value,
                    }
                    : variant
            )
        );
    };

    // ---------------------------------------------------------
    // Remove variant
    // ---------------------------------------------------------

    const removeVariant = (
        variantIndex: number
    ) => {
        setVariants((previous) =>
            previous.filter(
                (_, index) => index !== variantIndex
            )
        );
    };

    // ---------------------------------------------------------
    // Product images
    // ---------------------------------------------------------

    const handleProductImagesChange = (
        event: ChangeEvent<HTMLInputElement>
    ) => {
        const files = event.target.files;

        if (!files) return;

        const [file] = Array.from(files);
        const allowedTypes = ["image/png", "image/jpeg", "image/jpg"];
        const isAllowedType = file && allowedTypes.includes(file.type);

        if (!file || !isAllowedType) {
            setImages([]);
            updateFieldError(
                "images",
                "Only one PNG, JPG or JPEG image is allowed."
            );
            event.target.value = "";
            return;
        }

        setImages([file]);
        updateFieldError("images", undefined);

        event.target.value = "";
    };

    const removeProductImage = (
        imageIndex: number
    ) => {
        setImages((previous) => {
            const nextImages = previous.filter(
                (_, index) => index !== imageIndex
            );
            updateFieldError(
                "images",
                nextImages.length > 0
                    ? undefined
                    : "Please upload at least one product image."
            );
            return nextImages;
        });
    };

    // ---------------------------------------------------------
    // Variant images
    // ---------------------------------------------------------

    const handleVariantImagesChange = (
        variantIndex: number,
        event: ChangeEvent<HTMLInputElement>
    ) => {
        const files = event.target.files;

        if (!files) return;

        const selectedFiles = Array.from(files);

        setVariants((previous) =>
            previous.map((variant, index) =>
                index === variantIndex
                    ? {
                        ...variant,
                        variantImages: [
                            ...variant.variantImages,
                            ...selectedFiles,
                        ],
                    }
                    : variant
            )
        );

        event.target.value = "";
    };

    const removeVariantImage = (
        variantIndex: number,
        imageIndex: number
    ) => {
        setVariants((previous) =>
            previous.map((variant, index) =>
                index === variantIndex
                    ? {
                        ...variant,
                        variantImages:
                            variant.variantImages.filter(
                                (_, imageIndexItem) =>
                                    imageIndexItem !==
                                    imageIndex
                            ),
                    }
                    : variant
            )
        );
    };

    // ---------------------------------------------------------
    // Warehouse
    // ---------------------------------------------------------

    const addWarehouseToVariant = (
        variantIndex: number
    ) => {
        setVariants((previous) =>
            previous.map((variant, index) => {
                if (index !== variantIndex) {
                    return variant;
                }

                return {
                    ...variant,
                    warehouses: [
                        ...variant.warehouses,
                        {
                            warehouse: "",
                            quantity: 0,
                            unitCost:
                                variant.costPrice || 0,
                            reason:
                                "Initial stock setup",
                        },
                    ],
                };
            })
        );
    };

    const updateVariantWarehouse = (
        variantIndex: number,
        warehouseIndex: number,
        field: keyof VariantWarehouse,
        value: any
    ) => {
        setVariants((previous) =>
            previous.map((variant, index) => {
                if (index !== variantIndex) {
                    return variant;
                }

                return {
                    ...variant,
                    warehouses:
                        variant.warehouses.map(
                            (warehouse, index) =>
                                index === warehouseIndex
                                    ? {
                                        ...warehouse,
                                        [field]: value,
                                    }
                                    : warehouse
                        ),
                };
            })
        );
    };

    const removeWarehouseFromVariant = (
        variantIndex: number,
        warehouseIndex: number
    ) => {
        setVariants((previous) =>
            previous.map((variant, index) => {
                if (index !== variantIndex) {
                    return variant;
                }

                return {
                    ...variant,
                    warehouses:
                        variant.warehouses.filter(
                            (_, index) =>
                                index !== warehouseIndex
                        ),
                };
            })
        );
    };

    // ---------------------------------------------------------
    // Submit validation
    // ---------------------------------------------------------

    const validateProduct = () => {
        const nextFieldErrors: FormFieldErrors = {
            name: name.trim() ? undefined : "Please enter product name.",
            brand: selectedBrand ? undefined : "Please select a brand.",
            category: selectedCategories.length > 0 ? undefined : "Please select at least one category.",
            collection: selectedCollection
                ? undefined
                : "Please select a collection.",
            description: description.trim()
                ? undefined
                : "Please enter product description.",
            images: images.length > 0
                ? undefined
                : "Please upload at least one product image.",
        };

        setFieldErrors(nextFieldErrors);

        const hasFieldErrors = Object.values(nextFieldErrors).some(Boolean);
        if (hasFieldErrors) {
            showError("Please fix the highlighted fields.");
            return false;
        }

        if (variants.length === 0) {
            const variantError = "Please add at least one variant.";
            showError(variantError);
            setVariantModalMessage(variantError);
            return false;
        }

        for (
            let index = 0;
            index < variants.length;
            index++
        ) {
            const variant = variants[index];

            if (!variant.name.trim()) {
                showError(
                    `Please enter name for Variant ${index + 1
                    }.`
                );
                return false;
            }

            if (!calculatePrice(variant.pricing)) {
                showError(`Check the price and discount for Variant ${index + 1}.`);
                return false;
            }

            const invalidWarehouse =
                variant.warehouses.some(
                    (warehouse) =>
                        !warehouse.warehouse
                );

            if (invalidWarehouse) {
                showError(
                    `Please select warehouse for Variant ${index + 1
                    }.`
                );
                return false;
            }
        }

        setFormError("");
        return true;
    };

    // ---------------------------------------------------------
    // Submit
    // ---------------------------------------------------------

    const handleSubmit = async () => {
        if (!validateProduct()) {
            return;
        }

        if (!token) {
            showError(
                "Authentication token not found. Please login again."
            );
            return;
        }

        try {
            setSubmitting(true);

            const formData = new FormData();
            formData.append("freeDelivery", String(freeDelivery));

            formData.append(
                "name",
                name.trim()
            );

            formData.append(
                "description",
                description
            );

            formData.append(
                "shortDescription",
                shortDescription
            );

            formData.append(
                "brand",
                selectedBrand?.value || ""
            );

            formData.append(
                "categories",
                JSON.stringify(
                    selectedCategories.map((category) => category.value)
                )
            );

            formData.append(
                "isFeatured",
                String(isFeatured)
            );

            formData.append(
                "collections",
                JSON.stringify(
                    selectedCollection ? [selectedCollection.value] : []
                )
            );

            formData.append(
                "status",
                status.value
            );

            formData.append(
                "deliveryType",
                deliveryType.value
            );

            // Product image (single)
            if (images[0]) {
                formData.append("images", images[0]);
            }

            // Variants JSON
            const variantsForApi = variants.map(
                (variant) => ({
                    sku: variant.sku,
                    barcode: variant.barcode,
                    name: variant.name,

                    attributes:
                        variant.attributes,

                    ...calculatePrice(variant.pricing),
                    ...saleSchedule(variant.pricing),

                    costPrice:
                        Number(
                            variant.costPrice
                        ),

                    weight:
                        Number(variant.weight),

                    weightUnit:
                        variant.weightUnit,

                    status:
                        variant.status,

                    warehouses:
                        variant.warehouses,

                    /**
                     * Files themselves are not included
                     * in JSON.
                     */
                    variantImages: [],
                })
            );

            formData.append(
                "variants",
                JSON.stringify(
                    variantsForApi
                )
            );

            /**
             * Upload variant images.
             *
             * Index corresponds to the variant index.
             */
            variants.forEach(
                (variant, variantIndex) => {
                    variant.variantImages.forEach(
                        (image) => {
                            formData.append(
                                `variantImages[${variantIndex}]`,
                                image
                            );
                        }
                    );
                }
            );

            const apiUrl = `${process.env.NEXT_PUBLIC_API_URL}/products/full-setup`;

            const response = await axios.post(
                apiUrl,
                formData,
                {
                    headers: {
                        Authorization:
                            `Bearer ${token}`,
                    },
                }
            );

            dispatch(getproducts());

            const createdId = response.data?.product?._id;
            router.push(
                createdId
                    ? `/product/singleproductdetails/${createdId}`
                    : "/product"
            );
        } catch (error: any) {
            console.error(
                "Create product error:",
                error
            );

            showError(
                error?.response?.data?.message ||
                "Failed to create product."
            );
        } finally {
            setSubmitting(false);
        }
    };

    const totalStock = variants.reduce(
        (sum, variant) =>
            sum +
            variant.warehouses.reduce(
                (warehouseSum, warehouse) => warehouseSum + (Number(warehouse.quantity) || 0),
                0
            ),
        0
    );

    const requiredChecks = [
        { label: "Product name", done: Boolean(name.trim()) },
        { label: "Brand", done: Boolean(selectedBrand) },
        { label: "Category", done: selectedCategories.length > 0 },
        { label: "Collection", done: Boolean(selectedCollection) },
        { label: "Delivery type", done: Boolean(deliveryType?.value) },
        { label: "Description", done: Boolean(description.trim()) },
        { label: "Product images", done: images.length > 0 },
        { label: "At least one variant", done: variants.length > 0 },
    ];

    // ---------------------------------------------------------
    // JSX
    // ---------------------------------------------------------

    return (
        <Container fluid className="p-0">
            <Row className="g-0">
                <Col md={2} lg={2} className="p-0">
                    <Sidebar />
                </Col>

                <Col md={10} lg={10} className="p-0">
                    <div className="create-product-page">
                        <div className="create-product-content">
                            {/* Page Header */}
                            <div className="page-header">
                                <div className="page-header-content">
                                    <Link href="/product" className="cp-back-link">
                                        <FiArrowLeft size={15} />
                                        Back to Products
                                    </Link>
                                    <h1>Add New Product</h1>
                                    <p>
                                        Create a product with optional variants, pricing, images and warehouse stock.
                                    </p>
                                </div>

                                <div className="cp-header-actions">
                                    <Link href="/product" className="cp-btn cp-btn-ghost">
                                        Cancel
                                    </Link>
                                    <CommonButton
                                        type="button"
                                        className="Common_add_button"
                                        onClick={handleSubmit}
                                        disabled={submitting}
                                        leftIcon={<FiCheck size={16} />}
                                    >
                                        {submitting ? "Creating..." : "Create Product"}
                                    </CommonButton>
                                </div>
                            </div>

                            {formError && (
                                <div className="app-alert is-error" role="alert">
                                    <FiAlertCircle size={18} />
                                    <span>{formError}</span>
                                    <button
                                        type="button"
                                        className="app-alert-close"
                                        aria-label="Dismiss message"
                                        onClick={() => setFormError("")}
                                    >
                                        <FiX size={16} />
                                    </button>
                                </div>
                            )}

                            <div className="cp-layout">
                                <div className="cp-main">
                            {/* Product Information */}
                            <div className="product-card cp-card-info">
                                <div className="product-card-header">
                                    <div className="product-card-header-left">
                                        <div className="product-card-icon">
                                            <FiBox />
                                        </div>

                                        <div>
                                            <h3>Product Information</h3>
                                            <p>Give your product a clear name and description.</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="product-card-body">
                                    <CommonInputField
                                        id="product-name"
                                        label="Product Name"
                                        type="text"
                                        required
                                        value={name}
                                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                                        {
                                            const nextValue = e.target.value;
                                            setName(nextValue);
                                            updateFieldError(
                                                "name",
                                                nextValue.trim()
                                                    ? undefined
                                                    : "Please enter product name."
                                            );
                                        }
                                        }
                                        error={fieldErrors.name}
                                        placeholder="e.g. Classic Cotton T-Shirt"
                                    />

                                    <CommonInputField
                                        id="product-short-description"
                                        label="Short Description"
                                        type="text"
                                        value={shortDescription}
                                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                                            setShortDescription(e.target.value)
                                        }
                                        placeholder="A brief one-line summary"
                                    />

                                    <label className="common-form-label" htmlFor="product-description">
                                        Description <span className="required-star">*</span>
                                    </label>
                                    <textarea
                                        id="product-description"
                                        className={`product-textarea${fieldErrors.description ? " is-invalid" : ""}`}
                                        value={description}
                                        onChange={(e) => {
                                            const nextValue = e.target.value;
                                            setDescription(nextValue);
                                            updateFieldError(
                                                "description",
                                                nextValue.trim()
                                                    ? undefined
                                                    : "Please enter product description."
                                            );
                                        }}
                                        placeholder="Describe materials, features, sizing and care instructions"
                                        rows={6}
                                    />
                                    {fieldErrors.description && (
                                        <p className="cp-field-error" role="alert">
                                            {fieldErrors.description}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* Product Images */}
                            <div className="product-card cp-card-images">
                                <div className="product-card-header">
                                    <div className="product-card-header-left">
                                        <div className="product-card-icon">
                                            <FiImage />
                                        </div>

                                        <div>
                                            <h3>Product Images</h3>
                                            <p>The first image is used as the main product image. <span className="required-star">*</span></p>
                                        </div>
                                    </div>
                                    {images.length > 0 && (
                                        <span className="cp-chip">{images.length} selected</span>
                                    )}
                                </div>

                                <div className="product-card-body">
                                    <label className={`image-upload-box${fieldErrors.images ? " is-invalid" : ""}`}>
                                        <input
                                            type="file"
                                            accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                                            onChange={
                                                handleProductImagesChange
                                            }
                                        />

                                        <FiUploadCloud
                                            size={
                                                30
                                            }
                                        />

                                        <strong>
                                            Click to upload product image
                                        </strong>

                                        <span>
                                            Only one PNG, JPG or JPEG image allowed
                                        </span>
                                    </label>
                                    {fieldErrors.images && (
                                        <p className="cp-field-error" role="alert">
                                            {fieldErrors.images}
                                        </p>
                                    )}

                                    {images.length >
                                        0 && (
                                            <div className="image-preview-grid">
                                                {images.map(
                                                    (
                                                        image,
                                                        index
                                                    ) => (
                                                        <div
                                                            className="image-preview-item"
                                                            key={`${image.name}-${image.lastModified}-${image.size}-${index}`}
                                                        >
                                                            <FilePreviewImage
                                                                file={image}
                                                                alt={`Product ${index + 1}`}
                                                            />

                                                            {index === 0 && (
                                                                <span className="cp-cover-tag">Cover</span>
                                                            )}

                                                            <button
                                                                type="button"
                                                                aria-label={`Remove product image ${index + 1}`}
                                                                onClick={() =>
                                                                    removeProductImage(
                                                                        index
                                                                    )
                                                                }
                                                            >
                                                                <FiTrash2 />
                                                            </button>
                                                        </div>
                                                    )
                                                )}
                                            </div>
                                        )}
                                </div>
                            </div>

                            {/* Attributes */}
                            <div className="product-card cp-card-attributes">
                                <div className="product-card-header">
                                    <div className="product-card-header-left">
                                        <div className="product-card-icon">
                                            <FiSliders />
                                        </div>

                                        <div>
                                            <h3>Attributes &amp; Variants</h3>
                                            <p>Select optional attributes (like size/color). Variants are added manually below.</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="product-card-body">
                                    <label className="common-form-label">
                                        Select Attributes
                                    </label>
                                    <div className="attribute-selection-toolbar">
                                        <span className="attribute-selection-summary">
                                            {selectedAttributes.length} selected
                                        </span>
                                    </div>

                                    <Select
                                        isMulti
                                        value={
                                            selectedAttributes
                                        }
                                        onChange={
                                            handleAttributesChange
                                        }
                                        options={
                                            attributeOptions
                                        }
                                        placeholder="Select attributes..."
                                        className="common-react-select"
                                        classNamePrefix="select"
                                    />

                                    {selectedAttributes.length > 0 ? (
                                        <div className="selected-attributes-wrapper">
                                            {selectedAttributes.map(
                                                (
                                                    selectedAttribute
                                                ) => {
                                                    const options =
                                                        getAttributeOptions(
                                                            selectedAttribute.value
                                                        );

                                                    return (
                                                        <div
                                                            className="attribute-selection-box"
                                                            key={
                                                                selectedAttribute.value
                                                            }
                                                        >
                                                            <div className="attribute-selection-header">
                                                                <div>
                                                                    <h4>
                                                                        {
                                                                            selectedAttribute.label
                                                                        }
                                                                    </h4>

                                                                    <span>
                                                                        Select
                                                                        options
                                                                    </span>
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    className="attribute-delete-trigger"
                                                                    onClick={() =>
                                                                        setPendingAttributeDelete({
                                                                            id: selectedAttribute.value,
                                                                            label: selectedAttribute.label,
                                                                        })
                                                                    }
                                                                >
                                                                    <FiTrash2 size={14} />
                                                                    Remove
                                                                </button>
                                                            </div>

                                                            <Select
                                                                isMulti
                                                                value={
                                                                    selectedAttributeOptions[
                                                                    selectedAttribute
                                                                        .value
                                                                    ] ||
                                                                    []
                                                                }
                                                                onChange={(
                                                                    value
                                                                ) =>
                                                                    handleAttributeOptionsChange(
                                                                        selectedAttribute.value,
                                                                        value
                                                                    )
                                                                }
                                                                options={
                                                                    options
                                                                }
                                                                placeholder={`Select ${selectedAttribute.label} options`}
                                                                className="common-react-select mb-0"
                                                                classNamePrefix="select"
                                                            />
                                                        </div>
                                                    );
                                                }
                                            )}
                                        </div>
                                    ) : (
                                        <div className="attribute-empty-state">
                                            No attributes selected yet.
                                        </div>
                                    )}

                                    <div className="attribute-info-message">
                                        <FiCheck />
                                        <span>
                                            Product variants are independent from selected attributes.
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Product Variants */}
                            <div className="product-card cp-card-variants">
                                        <div className="product-card-header product-variants-header">
                                            <div className="product-card-header-left">
                                                <div className="product-card-icon">
                                                    <FiLayers />
                                                </div>

                                                <div>
                                                    <div className="product-section-title">
                                                        <h3>
                                                            Product
                                                            Variants
                                                        </h3>

                                                        <span className="variant-count">
                                                            {
                                                                variants.length
                                                            }{" "}
                                                            {variants.length ===
                                                                1
                                                                ? "Variant"
                                                                : "Variants"}
                                                        </span>
                                                    </div>

                                                    <p>
                                                        Manage
                                                        pricing,
                                                        inventory,
                                                        attributes
                                                        and images
                                                        for each
                                                        variant.
                                                    </p>
                                                </div>
                                            </div>

                                            <CommonButton
                                                type="button"
                                                className="cp-btn cp-btn-dark add-variant-button"
                                                onClick={
                                                    handleAddProductVariant
                                                }
                                                leftIcon={<FiPlus size={16} />}
                                            >
                                                Add Variant
                                            </CommonButton>
                                        </div>

                                        <div className="product-card-body">
                                            {variants.length > 0 ? (
                                                <div className="variants-list">
                                                    {variants.map(
                                                    (
                                                        variant,
                                                        variantIndex
                                                    ) => (
                                                        <div
                                                            className={`cp-variant-card ${variant.isManual
                                                                ? "manual-variant-card"
                                                                : ""
                                                                }`}
                                                            key={
                                                                variant.id ||
                                                                variantIndex
                                                            }
                                                        >
                                                            {/* Variant Header */}
                                                            <div className="variant-card-header">
                                                                <div className="variant-card-title">
                                                                    <div className="cp-variant-number">
                                                                        {variantIndex +
                                                                            1}
                                                                    </div>

                                                                    <div>
                                                                        <h4>
                                                                            {variant.name ||
                                                                                "New Product Variant"}
                                                                        </h4>

                                                                        <div className="variant-meta">
                                                                            {variant.isManual ? (
                                                                                <span className="manual-variant-badge">
                                                                                    Manual
                                                                                    Variant
                                                                                </span>
                                                                            ) : (
                                                                                <span className="auto-variant-badge">
                                                                                    Auto
                                                                                    Generated
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                </div>

                                                                <button
                                                                    type="button"
                                                                    className="remove-variant-button"
                                                                    onClick={() =>
                                                                        removeVariant(
                                                                            variantIndex
                                                                        )
                                                                    }
                                                                    title="Remove variant"
                                                                    aria-label={`Remove variant ${variantIndex + 1}`}
                                                                >
                                                                    <FiTrash2
                                                                        size={
                                                                            17
                                                                        }
                                                                    />
                                                                </button>
                                                            </div>

                                                            {/* Variant Fields */}
                                                            <div className="variant-fields">
                                                                <div className="cp-field-full">
                                                                    <CommonInputField
                                                                        id={`variant-${variantIndex}-name`}
                                                                        label="Variant Name"
                                                                        type="text"
                                                                        required
                                                                        value={
                                                                            variant.name
                                                                        }
                                                                        onChange={(
                                                                            e: React.ChangeEvent<HTMLInputElement>
                                                                        ) =>
                                                                            updateVariant(
                                                                                variantIndex,
                                                                                "name",
                                                                                e
                                                                                    .target
                                                                                    .value
                                                                            )
                                                                        }
                                                                        placeholder="Enter variant name"
                                                                    />
                                                                </div>

                                                                <Row className="g-3">
                                                                    <Col
                                                                        xs={12}
                                                                        sm={6}
                                                                    >
                                                                        <CommonInputField
                                                                            label="SKU"
                                                                            type="text"
                                                                            value={
                                                                                variant.sku
                                                                            }
                                                                            onChange={(
                                                                                e: React.ChangeEvent<HTMLInputElement>
                                                                            ) =>
                                                                                updateVariant(
                                                                                    variantIndex,
                                                                                    "sku",
                                                                                    e
                                                                                        .target
                                                                                        .value
                                                                                )
                                                                            }
                                                                            placeholder="Enter SKU"
                                                                        />
                                                                    </Col>

                                                                    <Col
                                                                        xs={12}
                                                                        sm={6}
                                                                    >
                                                                        <CommonInputField
                                                                            label="Barcode"
                                                                            type="text"
                                                                            value={
                                                                                variant.barcode
                                                                            }
                                                                            onChange={(
                                                                                e: React.ChangeEvent<HTMLInputElement>
                                                                            ) =>
                                                                                updateVariant(
                                                                                    variantIndex,
                                                                                    "barcode",
                                                                                    e
                                                                                        .target
                                                                                        .value
                                                                                )
                                                                            }
                                                                            placeholder="Enter barcode"
                                                                        />
                                                                    </Col>

                                                                    <Col xs={12}>
                                                                        <VariantPricing
                                                                            value={variant.pricing}
                                                                            onChange={(value) => updateVariant(variantIndex, "pricing", value)}
                                                                        />
                                                                    </Col>

                                                                    <Col
                                                                        xs={12}
                                                                        sm={6}
                                                                        xl={4}
                                                                    >
                                                                        <CommonInputField
                                                                            label="Cost Price"
                                                                            type="number"
                                                                            min={0}
                                                                            step="0.01"
                                                                            value={
                                                                                variant.costPrice
                                                                            }
                                                                            onChange={(
                                                                                e: React.ChangeEvent<HTMLInputElement>
                                                                            ) =>
                                                                                updateVariant(
                                                                                    variantIndex,
                                                                                    "costPrice",
                                                                                    Number(
                                                                                        e
                                                                                            .target
                                                                                            .value
                                                                                    )
                                                                                )
                                                                            }
                                                                            placeholder="0"
                                                                        />
                                                                    </Col>


                                                                    <Col
                                                                        xs={12}
                                                                        sm={6}
                                                                        xl={4}
                                                                    >
                                                                        <CommonInputField
                                                                            label="Weight"
                                                                            type="number"
                                                                            min={0}
                                                                            step="0.01"
                                                                            value={
                                                                                variant.weight
                                                                            }
                                                                            onChange={(
                                                                                e: React.ChangeEvent<HTMLInputElement>
                                                                            ) =>
                                                                                updateVariant(
                                                                                    variantIndex,
                                                                                    "weight",
                                                                                    Number(
                                                                                        e
                                                                                            .target
                                                                                            .value
                                                                                    )
                                                                                )
                                                                            }
                                                                            placeholder="0"
                                                                        />
                                                                    </Col>

                                                                    <Col
                                                                        xs={12}
                                                                        sm={6}
                                                                        xl={4}
                                                                    >
                                                                        <label className="common-form-label">
                                                                            Weight
                                                                            Unit
                                                                        </label>

                                                                        <Select
                                                                            value={{
                                                                                value:
                                                                                    variant.weightUnit,
                                                                                label:
                                                                                    variant.weightUnit ===
                                                                                        "kg"
                                                                                        ? "Kilogram (kg)"
                                                                                        : variant.weightUnit,
                                                                            }}
                                                                            onChange={(
                                                                                value
                                                                            ) =>
                                                                                updateVariant(
                                                                                    variantIndex,
                                                                                    "weightUnit",
                                                                                    value?.value ||
                                                                                    "kg"
                                                                                )
                                                                            }
                                                                            options={[
                                                                                {
                                                                                    value: "kg",
                                                                                    label: "Kilogram (kg)",
                                                                                },
                                                                                {
                                                                                    value: "g",
                                                                                    label: "Gram (g)",
                                                                                },
                                                                                {
                                                                                    value: "lb",
                                                                                    label: "Pound (lb)",
                                                                                },
                                                                            ]}
                                                                            isSearchable={false}
                                                                            className="common-react-select"
                                                                            classNamePrefix="select"
                                                                        />
                                                                    </Col>

                                                                    <Col
                                                                        xs={12}
                                                                        sm={6}
                                                                        xl={4}
                                                                    >
                                                                        <label className="common-form-label">
                                                                            Variant
                                                                            Status
                                                                        </label>

                                                                        <Select
                                                                            value={{
                                                                                value:
                                                                                    variant.status,
                                                                                label:
                                                                                    variant.status ===
                                                                                        "ACTIVE"
                                                                                        ? "Active"
                                                                                        : variant.status ===
                                                                                            "INACTIVE"
                                                                                            ? "Inactive"
                                                                                            : variant.status,
                                                                            }}
                                                                            onChange={(
                                                                                value
                                                                            ) =>
                                                                                updateVariant(
                                                                                    variantIndex,
                                                                                    "status",
                                                                                    value?.value ||
                                                                                    "ACTIVE"
                                                                                )
                                                                            }
                                                                            options={[
                                                                                {
                                                                                    value: "ACTIVE",
                                                                                    label: "Active",
                                                                                },
                                                                                {
                                                                                    value: "INACTIVE",
                                                                                    label: "Inactive",
                                                                                },
                                                                            ]}
                                                                            isSearchable={false}
                                                                            className="common-react-select"
                                                                            classNamePrefix="select"
                                                                        />
                                                                    </Col>
                                                                </Row>
                                                            </div>

                                                            {/* Automatic Attributes */}
                                                            {variant
                                                                .attributes
                                                                .length >
                                                                0 && (
                                                                    <div className="variant-attributes-section">
                                                                        <h5>
                                                                            Selected
                                                                            Attributes
                                                                        </h5>

                                                                        <div className="variant-attribute-list">
                                                                            {variant.attributes.map(
                                                                                (
                                                                                    variantAttribute,
                                                                                    attributeIndex
                                                                                ) => {
                                                                                    const attributeItem =
                                                                                        attributeList.find(
                                                                                            (
                                                                                                item: Attribute
                                                                                            ) =>
                                                                                                (item?._id ||
                                                                                                    item?.id) ===
                                                                                                variantAttribute.attribute
                                                                                        );

                                                                                    const optionList =
                                                                                        getAttributeOptions(
                                                                                            variantAttribute.attribute
                                                                                        );

                                                                                    const optionItem =
                                                                                        optionList.find(
                                                                                            (
                                                                                                option
                                                                                            ) =>
                                                                                                option.value ===
                                                                                                variantAttribute.option
                                                                                        );

                                                                                    return (
                                                                                        <div
                                                                                            className="variant-attribute-badge"
                                                                                            key={
                                                                                                attributeIndex
                                                                                            }
                                                                                        >
                                                                                            <strong>
                                                                                                {
                                                                                                    attributeItem?.name
                                                                                                }
                                                                                                :
                                                                                            </strong>

                                                                                            <span>
                                                                                                {
                                                                                                    optionItem?.label
                                                                                                }
                                                                                            </span>
                                                                                        </div>
                                                                                    );
                                                                                }
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                )}

                                                            {/* Variant Images */}
                                                            <div className="variant-section">
                                                                <div className="variant-section-heading">
                                                                    <div>
                                                                        <h5>
                                                                            Variant
                                                                            Images
                                                                        </h5>

                                                                        <p>
                                                                            Upload
                                                                            images
                                                                            specifically
                                                                            for
                                                                            this
                                                                            variant.
                                                                        </p>
                                                                    </div>
                                                                </div>

                                                                <label className="variant-image-upload">
                                                                    <input
                                                                        type="file"
                                                                        accept="image/*"
                                                                        multiple
                                                                        onChange={(
                                                                            event
                                                                        ) =>
                                                                            handleVariantImagesChange(
                                                                                variantIndex,
                                                                                event
                                                                            )
                                                                        }
                                                                    />

                                                                    <FiUploadCloud
                                                                        size={
                                                                            25
                                                                        }
                                                                    />

                                                                    <span>
                                                                        Add
                                                                        Variant
                                                                        Images
                                                                    </span>
                                                                </label>

                                                                {variant
                                                                    .variantImages
                                                                    .length >
                                                                    0 && (
                                                                        <div className="image-preview-grid">
                                                                            {variant.variantImages.map(
                                                                                (
                                                                                    image,
                                                                                    imageIndex
                                                                                ) => (
                                                                                    <div
                                                                                        className="image-preview-item"
                                                                                        key={`${image.name}-${image.lastModified}-${image.size}-${imageIndex}`}
                                                                                    >
                                                                                        <FilePreviewImage
                                                                                            file={image}
                                                                                            alt={`Variant ${variantIndex + 1}`}
                                                                                        />

                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() =>
                                                                                                removeVariantImage(
                                                                                                    variantIndex,
                                                                                                    imageIndex
                                                                                                )
                                                                                            }
                                                                                        >
                                                                                            <FiTrash2 />
                                                                                        </button>
                                                                                    </div>
                                                                                )
                                                                            )}
                                                                        </div>
                                                                    )}
                                                            </div>

                                                            {/* Warehouses */}
                                                            <div className="variant-section">
                                                                <div className="variant-section-heading warehouse-heading">
                                                                    <div>
                                                                        <h5>
                                                                            Warehouse
                                                                            Inventory
                                                                        </h5>

                                                                        <p>
                                                                            Assign
                                                                            stock
                                                                            for
                                                                            this
                                                                            variant.
                                                                        </p>
                                                                    </div>

                                                                    <CommonButton
                                                                        type="button"
                                                                        className="cp-btn cp-btn-outline small-add-button"
                                                                        onClick={() =>
                                                                            addWarehouseToVariant(
                                                                                variantIndex
                                                                            )
                                                                        }
                                                                        leftIcon={<FiPlus size={15} />}
                                                                    >
                                                                        Add Warehouse
                                                                    </CommonButton>
                                                                </div>

                                                                {variant
                                                                    .warehouses
                                                                    .length ===
                                                                    0 && (
                                                                        <div className="empty-warehouse-box">
                                                                            No
                                                                            warehouse
                                                                            assigned
                                                                            yet.
                                                                        </div>
                                                                    )}

                                                                {variant.warehouses.map(
                                                                    (
                                                                        warehouse,
                                                                        warehouseIndex
                                                                    ) => (
                                                                        <div
                                                                            className="warehouse-row"
                                                                            key={
                                                                                warehouseIndex
                                                                            }
                                                                        >
                                                                            <div className="warehouse-row-number">
                                                                                {warehouseIndex +
                                                                                    1}
                                                                            </div>

                                                                            <div className="warehouse-row-fields">
                                                                                <div>
                                                                                    <label className="common-form-label">
                                                                                        Warehouse
                                                                                    </label>

                                                                                    <Select
                                                                                        value={
                                                                                            warehouseOptions.find(
                                                                                                (
                                                                                                    option
                                                                                                ) =>
                                                                                                    option.value ===
                                                                                                    warehouse.warehouse
                                                                                            ) ||
                                                                                            null
                                                                                        }
                                                                                        onChange={(
                                                                                            value
                                                                                        ) =>
                                                                                            updateVariantWarehouse(
                                                                                                variantIndex,
                                                                                                warehouseIndex,
                                                                                                "warehouse",
                                                                                                value?.value ||
                                                                                                ""
                                                                                            )
                                                                                        }
                                                                                        options={
                                                                                            warehouseOptions
                                                                                        }
                                                                                        placeholder="Select warehouse"
                                                                                        isClearable
                                                                                        className="common-react-select mb-0"
                                                                                        classNamePrefix="select"
                                                                                    />
                                                                                </div>

                                                                                <CommonInputField
                                                                                    label="Quantity"
                                                                                    type="number"
                                                                                    min={0}
                                                                                    value={
                                                                                        warehouse.quantity
                                                                                    }
                                                                                    onChange={(
                                                                                        e: React.ChangeEvent<HTMLInputElement>
                                                                                    ) =>
                                                                                        updateVariantWarehouse(
                                                                                            variantIndex,
                                                                                            warehouseIndex,
                                                                                            "quantity",
                                                                                            Number(
                                                                                                e
                                                                                                    .target
                                                                                                    .value
                                                                                            )
                                                                                        )
                                                                                    }
                                                                                    placeholder="0"
                                                                                />

                                                                                <CommonInputField
                                                                                    label="Unit Cost"
                                                                                    type="number"
                                                                                    min={0}
                                                                                    step="0.01"
                                                                                    value={
                                                                                        warehouse.unitCost
                                                                                    }
                                                                                    onChange={(
                                                                                        e: React.ChangeEvent<HTMLInputElement>
                                                                                    ) =>
                                                                                        updateVariantWarehouse(
                                                                                            variantIndex,
                                                                                            warehouseIndex,
                                                                                            "unitCost",
                                                                                            Number(
                                                                                                e
                                                                                                    .target
                                                                                                    .value
                                                                                            )
                                                                                        )
                                                                                    }
                                                                                    placeholder="0"
                                                                                />

                                                                                <CommonInputField
                                                                                    label="Reason"
                                                                                    type="text"
                                                                                    value={
                                                                                        warehouse.reason
                                                                                    }
                                                                                    onChange={(
                                                                                        e: React.ChangeEvent<HTMLInputElement>
                                                                                    ) =>
                                                                                        updateVariantWarehouse(
                                                                                            variantIndex,
                                                                                            warehouseIndex,
                                                                                            "reason",
                                                                                            e
                                                                                                .target
                                                                                                .value
                                                                                        )
                                                                                    }
                                                                                    placeholder="Initial stock setup"
                                                                                />

                                                                                <button
                                                                                    type="button"
                                                                                    className="remove-warehouse-button"
                                                                                    onClick={() =>
                                                                                        removeWarehouseFromVariant(
                                                                                            variantIndex,
                                                                                            warehouseIndex
                                                                                        )
                                                                                    }
                                                                                    title="Remove warehouse"
                                                                                    aria-label={`Remove warehouse ${warehouseIndex + 1}`}
                                                                                >
                                                                                    <FiTrash2
                                                                                        size={
                                                                                            17
                                                                                        }
                                                                                    />
                                                                                    <span className="cp-remove-label">Remove</span>
                                                                                </button>
                                                                            </div>
                                                                        </div>
                                                                    )
                                                                )}
                                                            </div>
                                                        </div>
                                                    )
                                                    )}
                                                </div>
                                            ) : (
                                                <p className="variants-empty-state">
                                                    No variants added yet. You can create the product without variants or click <strong>Add Variant</strong>.
                                                </p>
                                            )}
                                        </div>
                                    </div>

                            {/* Bottom Actions */}
                                </div>

                                <aside className="cp-aside">
                                    <div className="product-card cp-card-status">
                                        <div className="product-card-header">
                                            <div className="product-card-header-left">
                                                <div className="product-card-icon">
                                                    <FiCheckCircle />
                                                </div>
                                                <div>
                                                    <h3>Status</h3>
                                                    <p>Control product visibility.</p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="product-card-body">
                                            <label className="common-form-label" htmlFor="product-status">
                                                Product Status
                                            </label>
                                            <Select
                                                inputId="product-status"
                                                value={status}
                                                onChange={(value) => {
                                                    if (value) {
                                                        setStatus(value);
                                                    }
                                                }}
                                                options={[
                                                    { value: "ACTIVE", label: "Active" },
                                                    { value: "DRAFT", label: "Draft" },
                                                    { value: "INACTIVE", label: "Inactive" },
                                                ]}
                                                isSearchable={false}
                                                className="common-react-select"
                                                classNamePrefix="select"
                                            />

                                            <label className="common-form-label mt-3" htmlFor="product-delivery-type">
                                                Delivery Type
                                            </label>
                                            <Select
                                                inputId="product-delivery-type"
                                                value={deliveryType}
                                                onChange={(value) => {
                                                    if (value) {
                                                        setDeliveryType(value);
                                                    }
                                                }}
                                                options={DELIVERY_TYPE_OPTIONS}
                                                isSearchable={false}
                                                className="common-react-select"
                                                classNamePrefix="select"
                                            />

                                            <label className="cp-switch">
                                                <input type="checkbox" checked={freeDelivery}
                                                    onChange={(event) => setFreeDelivery(event.target.checked)} />
                                                <span className="cp-switch-track" aria-hidden="true" />
                                                <span className="cp-switch-text">
                                                    <strong>Free delivery</strong>
                                                    <small>Applies to all variants of this product</small>
                                                </span>
                                            </label>

                                            <label className="cp-switch">
                                                <input
                                                    type="checkbox"
                                                    role="switch"
                                                    checked={isFeatured}
                                                    onChange={(e) => setIsFeatured(e.target.checked)}
                                                />
                                                <span className="cp-switch-track" aria-hidden="true" />
                                                <span className="cp-switch-text">
                                                    <strong>Featured product</strong>
                                                    <small>Highlight on storefront listings</small>
                                                </span>
                                            </label>

                                            <div className="cp-collections">
                                                <label className="common-form-label" htmlFor="product-collection">
                                                    Collections <span className="required-star">*</span>
                                                </label>
                                                <small className="cp-collections-hint">
                                                    Show this product in storefront rows such as New Arrival, Recommended or Packages.
                                                </small>
                                                <Select
                                                    inputId="product-collection"
                                                    value={selectedCollection}
                                                    onChange={(value) => {
                                                        setSelectedCollection(value);
                                                        updateFieldError(
                                                            "collection",
                                                            value ? undefined : "Please select a collection."
                                                        );
                                                    }}
                                                    options={collectionOptions}
                                                    placeholder={collectionsLoading ? "Loading collections..." : "Select collection"}
                                                    isClearable
                                                    isDisabled={submitting || collectionsLoading || collectionsError}
                                                    className={`common-react-select mb-0${fieldErrors.collection ? " is-invalid" : ""}`}
                                                    classNamePrefix="select"
                                                />
                                                {collectionsError && (
                                                    <p className="cp-field-error" role="alert">
                                                        Could not load collections.
                                                    </p>
                                                )}
                                                {fieldErrors.collection && (
                                                    <p className="cp-field-error" role="alert">
                                                        {fieldErrors.collection}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="product-card cp-card-organization">
                                        <div className="product-card-header">
                                            <div className="product-card-header-left">
                                                <div className="product-card-icon">
                                                    <FiFolder />
                                                </div>
                                                <div>
                                                    <h3>Organization</h3>
                                                    <p>Brand and category.</p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="product-card-body">
                                            <label className="common-form-label" htmlFor="product-brand">
                                                Brand <span className="required-star">*</span>
                                            </label>
                                            <Select
                                                inputId="product-brand"
                                                value={selectedBrand}
                                                onChange={(value) => {
                                                    setSelectedBrand(value);
                                                    updateFieldError(
                                                        "brand",
                                                        value ? undefined : "Please select a brand."
                                                    );
                                                }}
                                                options={brandOptions}
                                                placeholder="Select brand"
                                                isClearable
                                                className={`common-react-select${fieldErrors.brand ? " is-invalid" : ""}`}
                                                classNamePrefix="select"
                                            />
                                            {fieldErrors.brand && (
                                                <p className="cp-field-error" role="alert">
                                                    {fieldErrors.brand}
                                                </p>
                                            )}

                                            <label className="common-form-label" htmlFor="product-category">
                                                Category <span className="required-star">*</span>
                                            </label>
                                            <Select
                                                inputId="product-category"
                                                value={selectedCategories}
                                                onChange={(value) => {
                                                    setSelectedCategories(value ? [...value] : []);
                                                    updateFieldError(
                                                        "category",
                                                        value && value.length > 0
                                                            ? undefined
                                                            : "Please select at least one category."
                                                    );
                                                }}
                                                options={categoryOptions}
                                                placeholder="Select categories"
                                                isMulti
                                                closeMenuOnSelect={false}
                                                className={`common-react-select mb-0${fieldErrors.category ? " is-invalid" : ""}`}
                                                classNamePrefix="select"
                                            />
                                            {fieldErrors.category && (
                                                <p className="cp-field-error" role="alert">
                                                    {fieldErrors.category}
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    <div className="product-card cp-summary">
                                        <div className="product-card-header">
                                            <div className="product-card-header-left">
                                                <div className="product-card-icon">
                                                    <FiClipboard />
                                                </div>
                                                <div>
                                                    <h3>Summary</h3>
                                                    <p>Review before creating.</p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="product-card-body">
                                            <div className="cp-summary-stats">
                                                <div>
                                                    <span>Images</span>
                                                    <strong>{images.length}</strong>
                                                </div>
                                                <div>
                                                    <span>Variants</span>
                                                    <strong>{variants.length}</strong>
                                                </div>
                                                <div>
                                                    <span>Stock</span>
                                                    <strong>{totalStock}</strong>
                                                </div>
                                            </div>

                                            <ul className="cp-checklist">
                                                {requiredChecks.map((check) => (
                                                    <li key={check.label} className={check.done ? "is-done" : ""}>
                                                        <span className="cp-check-dot" aria-hidden="true">
                                                            {check.done && <FiCheck size={11} />}
                                                        </span>
                                                        {check.label}
                                                        <span className="visually-hidden">
                                                            {check.done ? " (complete)" : " (missing)"}
                                                        </span>
                                                    </li>
                                                ))}
                                            </ul>

                                            <CommonButton
                                                type="button"
                                                className="cp-btn cp-btn-gold product-submit-button"
                                                onClick={handleSubmit}
                                                disabled={submitting}
                                                fullWidth
                                            >
                                                {submitting ? "Creating Product..." : "Create Product"}
                                            </CommonButton>
                                        </div>
                                    </div>
                                </aside>
                            </div>

                            {/* Sticky action bar for small screens */}
                            <div className="cp-mobile-bar">
                                <div className="cp-mobile-bar-info">
                                    <strong>{variants.length} variant{variants.length === 1 ? "" : "s"}</strong>
                                    <span>{requiredChecks.filter((c) => c.done).length}/{requiredChecks.length} required done</span>
                                </div>
                                <CommonButton
                                    type="button"
                                    className="cp-btn cp-btn-gold"
                                    onClick={handleSubmit}
                                    disabled={submitting}
                                >
                                    {submitting ? "Creating..." : "Create Product"}
                                </CommonButton>
                            </div>
                        </div>
                        {variantModalMessage && (
                            <div
                                className="cp-modal-overlay"
                                role="presentation"
                                onClick={() => setVariantModalMessage("")}
                            >
                                <div
                                    className="cp-modal"
                                    role="dialog"
                                    aria-modal="true"
                                    aria-labelledby="variant-error-modal-title"
                                    onClick={(event) => event.stopPropagation()}
                                >
                                    <h3 id="variant-error-modal-title">Validation Error</h3>
                                    <p>{variantModalMessage}</p>
                                    <div className="cp-modal-actions">
                                        <CommonButton
                                            type="button"
                                            className="cp-btn cp-btn-gold"
                                            onClick={() => setVariantModalMessage("")}
                                        >
                                            OK
                                        </CommonButton>
                                    </div>
                                </div>
                            </div>
                        )}
                        {pendingAttributeDelete && (
                            <div
                                className="cp-modal-overlay"
                                role="presentation"
                                onClick={() => setPendingAttributeDelete(null)}
                            >
                                <div
                                    className="cp-modal"
                                    role="dialog"
                                    aria-modal="true"
                                    aria-labelledby="attribute-delete-modal-title"
                                    onClick={(event) => event.stopPropagation()}
                                >
                                    <h3 id="attribute-delete-modal-title">Delete Attribute</h3>
                                    <p>
                                        Are you sure you want to delete this attribute?
                                    </p>
                                    <p className="attribute-delete-modal-target">
                                        {pendingAttributeDelete.label}
                                    </p>
                                    <div className="cp-modal-actions attribute-delete-modal-actions">
                                        <button
                                            type="button"
                                            className="attribute-delete-modal-delete"
                                            onClick={handleConfirmAttributeDelete}
                                        >
                                            Delete Attribute
                                        </button>
                                        <button
                                            type="button"
                                            className="attribute-delete-modal-cancel"
                                            onClick={() => setPendingAttributeDelete(null)}
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </Col>
            </Row>
        </Container>
    );
};

export default CreateProduct;

