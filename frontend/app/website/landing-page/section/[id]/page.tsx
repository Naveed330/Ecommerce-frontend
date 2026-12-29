"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import axios from "axios";
import { Col, Container, Form, Modal, Row, Table } from "react-bootstrap";
import { FiArrowDown, FiArrowLeft, FiArrowUp, FiEdit2, FiPlus, FiTrash2, FiX } from "react-icons/fi";

import Sidebar from "@/components/sidebar/Sidebar";
import CommonButton from "@/components/commonButton/CommonButton";
import "../../../../roles/userRolesStyle.css";
import "../../../website-cms.css";
import {
    PRODUCT_SOURCE_LABELS,
    SECTION_TYPE_META,
    getApiBase,
    refId,
    type LandingItem,
    type LandingSection,
    type NamedRef,
    type ProductSourceMode,
    type StoreProductSummary,
} from "../../../landingPageTypes";
import { LANDING_API, errorMessage, useAuthConfig } from "../../cmsApi";
import SectionItemModal from "../../SectionItemModal";
import { useCollections } from "../../../../product/collections/collectionsApi";
import NewsletterSubscribers from "../../NewsletterSubscribers";

interface SectionForm {
    name: string;
    title: string;
    titleAr: string;
    subtitle: string;
    subtitleAr: string;
    viewAllUrl: string;
    layout: "carousel" | "grid";
    dealEndsAt: string;
    isActive: boolean;
    mode: ProductSourceMode;
    category: string;
    brand: string;
    productCollection: string;
    products: NamedRef[];
    limit: number;
}

const toLocalInput = (iso?: string | null) => {
    if (!iso) return "";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    const offset = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

const toForm = (section: LandingSection): SectionForm => ({
    name: section.name ?? "",
    title: section.title ?? "",
    titleAr: section.titleAr ?? "",
    subtitle: section.subtitle ?? "",
    subtitleAr: section.subtitleAr ?? "",
    viewAllUrl: section.viewAllUrl ?? "",
    layout: section.layout ?? "carousel",
    dealEndsAt: toLocalInput(section.dealEndsAt),
    isActive: section.isActive !== false,
    mode: section.productSource?.mode ?? "NEWEST",
    category: refId(section.productSource?.category),
    brand: refId(section.productSource?.brand),
    productCollection: refId(section.productSource?.productCollection),
    products: (section.productSource?.products ?? []).map((product) =>
        typeof product === "string" ? { _id: product, name: product } : product,
    ),
    limit: section.productSource?.limit ?? 10,
});

const itemPreview = (item: LandingItem) => item.imageUrl || item.secondaryImageUrl || item.logoUrl || null;

const LandingSectionEditor = () => {
    const params = useParams<{ id: string }>();
    const router = useRouter();
    const id = typeof params?.id === "string" ? params.id : "";
    const authConfig = useAuthConfig();

    const [section, setSection] = useState<LandingSection | null>(null);
    const [form, setForm] = useState<SectionForm | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const [categories, setCategories] = useState<NamedRef[]>([]);
    const [brands, setBrands] = useState<NamedRef[]>([]);
    const { collections } = useCollections();
    const [productQuery, setProductQuery] = useState("");
    const [productResults, setProductResults] = useState<StoreProductSummary[]>([]);

    const [itemModal, setItemModal] = useState<{ open: boolean; item?: LandingItem }>({ open: false });
    const [deleteItem, setDeleteItem] = useState<LandingItem | null>(null);

    const fetchSection = useCallback(
        () =>
            axios
                .get<{ section: LandingSection }>(`${LANDING_API()}/sections/${id}`, authConfig)
                .then(({ data }) => data.section),
        [id, authConfig],
    );

    const load = useCallback(
        async (resetForm = true) => {
            try {
                const next = await fetchSection();
                setSection(next);
                if (resetForm) setForm(toForm(next));
                setError("");
            } catch (err) {
                setError(errorMessage(err, "Failed to load section."));
            }
        },
        [fetchSection],
    );

    useEffect(() => {
        if (!id) return;
        let cancelled = false;
        fetchSection()
            .then((next) => {
                if (cancelled) return;
                // Hero banners are edited in the dedicated hero manager.
                if (next.type === "HERO_GRID") {
                    router.replace("/website/landing-page/hero-banner");
                    return;
                }
                setSection(next);
                setForm(toForm(next));
            })
            .catch((err) => {
                if (!cancelled) setError(errorMessage(err, "Failed to load section."));
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [id, fetchSection, router]);

    useEffect(() => {
        const api = getApiBase();
        axios
            .get<{ categories: NamedRef[] }>(`${api}/categories/public`)
            .then(({ data }) => setCategories(data.categories ?? []))
            .catch(() => setCategories([]));
        axios
            .get<{ brands: NamedRef[] }>(`${api}/brands/public`)
            .then(({ data }) => setBrands(data.brands ?? []))
            .catch(() => setBrands([]));
    }, []);

    useEffect(() => {
        const query = productQuery.trim();
        if (!query) return;
        const timer = window.setTimeout(() => {
            axios
                .get<{ products: StoreProductSummary[] }>(`${getApiBase()}/store/products`, {
                    params: { search: query, limit: 8 },
                })
                .then(({ data }) => setProductResults(data.products ?? []))
                .catch(() => setProductResults([]));
        }, 300);
        return () => window.clearTimeout(timer);
    }, [productQuery]);

    const meta = section ? SECTION_TYPE_META[section.type] : undefined;
    const update = <K extends keyof SectionForm>(key: K, value: SectionForm[K]) =>
        setForm((prev) => (prev ? { ...prev, [key]: value } : prev));

    const save = async () => {
        if (!form || !meta) return;
        setSaving(true);
        setError("");
        setNotice("");
        try {
            const body: Record<string, unknown> = { name: form.name, isActive: form.isActive };
            if (meta.hasTitle) Object.assign(body, { title: form.title, titleAr: form.titleAr });
            if (meta.hasSubtitle) Object.assign(body, { subtitle: form.subtitle, subtitleAr: form.subtitleAr });
            if (meta.hasViewAll) body.viewAllUrl = form.viewAllUrl.trim();
            if (meta.hasLayout) body.layout = form.layout;
            if (meta.hasDealEndsAt) body.dealEndsAt = form.dealEndsAt ? new Date(form.dealEndsAt).toISOString() : null;
            if (meta.hasProductSource) {
                body.productSource = {
                    mode: form.mode,
                    limit: Number(form.limit),
                    category: form.mode === "CATEGORY" ? form.category || null : null,
                    brand: form.mode === "BRAND" ? form.brand || null : null,
                    productCollection: form.mode === "COLLECTION" ? form.productCollection || null : null,
                    products: form.mode === "MANUAL" ? form.products.map((p) => p._id) : [],
                };
            } else if (meta.hasCategoryLimit) {
                body.productSource = { limit: Number(form.limit) };
            }
            await axios.patch(`${LANDING_API()}/sections/${id}`, body, authConfig);
            await load();
            setNotice("Section saved.");
        } catch (err) {
            setError(errorMessage(err, "Failed to save section."));
        } finally {
            setSaving(false);
        }
    };

    const runItemAction = async (action: () => Promise<unknown>) => {
        setBusy(true);
        setError("");
        try {
            await action();
            await load(false);
        } catch (err) {
            setError(errorMessage(err));
        } finally {
            setBusy(false);
        }
    };

    const moveItem = (index: number, delta: number) => {
        if (!section) return;
        const items = [...section.items];
        const target = index + delta;
        if (target < 0 || target >= items.length) return;
        [items[index], items[target]] = [items[target], items[index]];
        setSection({ ...section, items });
        runItemAction(() =>
            axios.put(`${LANDING_API()}/sections/${id}/items/reorder`, { ids: items.map((i) => i._id) }, authConfig),
        );
    };

    const confirmDeleteItem = async () => {
        if (!deleteItem) return;
        const itemId = deleteItem._id;
        setDeleteItem(null);
        await runItemAction(() => axios.delete(`${LANDING_API()}/sections/${id}/items/${itemId}`, authConfig));
    };

    const addProduct = (product: StoreProductSummary) => {
        if (!form || form.products.some((p) => p._id === product._id)) return;
        update("products", [...form.products, { _id: product._id, name: product.name, slug: product.slug }]);
        setProductQuery("");
        setProductResults([]);
    };

    const itemsMeta = meta?.items;
    const itemCount = section?.items.length ?? 0;
    const canAddItem = itemsMeta && (!itemsMeta.max || itemCount < itemsMeta.max);

    return (
        <div>
            <Container fluid className="p-0">
                <Row className="g-0">
                    <Col md={2} lg={2} className="p-0">
                        <Sidebar />
                    </Col>

                    <Col md={10} lg={10} className="p-0">
                        <div className="user-roles-content mt-3">
                            <Link href="/website/landing-page" className="cms-back-link">
                                <FiArrowLeft size={14} /> Back to Landing Page
                            </Link>

                            {loading ? (
                                <p className="app-muted mt-3">Loading section…</p>
                            ) : !section || !form || !meta ? (
                                <div className="cms-not-found">
                                    <h2>Section not found</h2>
                                    <p>{error || "This landing page section doesn't exist."}</p>
                                </div>
                            ) : (
                                <>
                                    <div className="page-header">
                                        <div className="page-header-content">
                                            <h1>{section.name || meta.label}</h1>
                                            <p>
                                                {meta.label} — {meta.description}
                                            </p>
                                        </div>
                                        <CommonButton
                                            type="button"
                                            className="Common_add_button"
                                            onClick={save}
                                            loading={saving}
                                        >
                                            Save section
                                        </CommonButton>
                                    </div>

                                    {error && (
                                        <div className="app-alert is-error mt-3" role="alert">
                                            {error}
                                        </div>
                                    )}
                                    {notice && !error && (
                                        <div className="app-alert is-success mt-3" role="status">
                                            {notice}
                                        </div>
                                    )}

                                    <div className="cms-panel">
                                        <Row className="g-3">
                                            <Col md={8}>
                                                <Form.Label>Internal name</Form.Label>
                                                <Form.Control
                                                    value={form.name}
                                                    placeholder={meta.label}
                                                    onChange={(e) => update("name", e.target.value)}
                                                />
                                            </Col>
                                            <Col md={4} className="d-flex align-items-end">
                                                <Form.Check
                                                    type="switch"
                                                    id="cms-section-active"
                                                    label="Visible on the website"
                                                    checked={form.isActive}
                                                    onChange={(e) => update("isActive", e.target.checked)}
                                                />
                                            </Col>

                                            {meta.hasTitle && (
                                                <>
                                                    <Col md={6}>
                                                        <Form.Label>Heading (English)</Form.Label>
                                                        <Form.Control
                                                            value={form.title}
                                                            onChange={(e) => update("title", e.target.value)}
                                                        />
                                                    </Col>
                                                    <Col md={6}>
                                                        <Form.Label>Heading (Arabic)</Form.Label>
                                                        <Form.Control
                                                            dir="rtl"
                                                            value={form.titleAr}
                                                            onChange={(e) => update("titleAr", e.target.value)}
                                                        />
                                                    </Col>
                                                </>
                                            )}
                                            {meta.hasSubtitle && (
                                                <>
                                                    <Col md={6}>
                                                        <Form.Label>Subheading (English)</Form.Label>
                                                        <Form.Control
                                                            value={form.subtitle}
                                                            onChange={(e) => update("subtitle", e.target.value)}
                                                        />
                                                    </Col>
                                                    <Col md={6}>
                                                        <Form.Label>Subheading (Arabic)</Form.Label>
                                                        <Form.Control
                                                            dir="rtl"
                                                            value={form.subtitleAr}
                                                            onChange={(e) => update("subtitleAr", e.target.value)}
                                                        />
                                                    </Col>
                                                </>
                                            )}
                                            {meta.hasViewAll && (
                                                <Col md={6}>
                                                    <Form.Label>&quot;View all&quot; link</Form.Label>
                                                    <Form.Control
                                                        value={form.viewAllUrl}
                                                        placeholder="/store/category"
                                                        onChange={(e) => update("viewAllUrl", e.target.value)}
                                                    />
                                                </Col>
                                            )}
                                            {meta.hasLayout && (
                                                <Col md={3}>
                                                    <Form.Label>Layout</Form.Label>
                                                    <Form.Select
                                                        value={form.layout}
                                                        onChange={(e) => update("layout", e.target.value as "carousel" | "grid")}
                                                    >
                                                        <option value="carousel">Carousel</option>
                                                        <option value="grid">Grid</option>
                                                    </Form.Select>
                                                </Col>
                                            )}
                                            {meta.hasDealEndsAt && (
                                                <Col md={6}>
                                                    <Form.Label>Deal ends at</Form.Label>
                                                    <Form.Control
                                                        type="datetime-local"
                                                        value={form.dealEndsAt}
                                                        onChange={(e) => update("dealEndsAt", e.target.value)}
                                                    />
                                                    <Form.Text>
                                                        The banner hides when this deadline passes. Leave empty to show the sale without a timer. Product discounts remain until edited in the catalog.
                                                    </Form.Text>
                                                </Col>
                                            )}
                                            {meta.hasCategoryLimit && (
                                                <Col md={3}>
                                                    <Form.Label>Max categories</Form.Label>
                                                    <Form.Control
                                                        type="number"
                                                        min={1}
                                                        max={50}
                                                        value={form.limit}
                                                        onChange={(e) => update("limit", Number(e.target.value))}
                                                    />
                                                </Col>
                                            )}
                                        </Row>
                                    </div>

                                    {meta.hasProductSource && (
                                        <div className="cms-panel">
                                            <h2 className="cms-panel-title">Products</h2>
                                            {section.type === "DEAL_COUNTDOWN" && (
                                                <p className="small text-secondary">Choose “Products on sale” to include discounted products automatically, or hand-pick products. Only products with a current discount appear.</p>
                                            )}
                                            <Row className="g-3">
                                                <Col md={6}>
                                                    <Form.Label>Source</Form.Label>
                                                    <Form.Select
                                                        value={form.mode}
                                                        onChange={(e) => update("mode", e.target.value as ProductSourceMode)}
                                                    >
                                                        {(Object.keys(PRODUCT_SOURCE_LABELS) as ProductSourceMode[]).map((mode) => (
                                                            <option key={mode} value={mode}>
                                                                {PRODUCT_SOURCE_LABELS[mode]}
                                                            </option>
                                                        ))}
                                                    </Form.Select>
                                                </Col>
                                                <Col md={3}>
                                                    <Form.Label>Max products</Form.Label>
                                                    <Form.Control
                                                        type="number"
                                                        min={1}
                                                        max={50}
                                                        value={form.limit}
                                                        onChange={(e) => update("limit", Number(e.target.value))}
                                                    />
                                                </Col>
                                                {form.mode === "CATEGORY" && (
                                                    <Col md={6}>
                                                        <Form.Label>Category</Form.Label>
                                                        <Form.Select
                                                            value={form.category}
                                                            onChange={(e) => update("category", e.target.value)}
                                                        >
                                                            <option value="">Select a category</option>
                                                            {categories.map((category) => (
                                                                <option key={category._id} value={category._id}>
                                                                    {category.name}
                                                                </option>
                                                            ))}
                                                        </Form.Select>
                                                    </Col>
                                                )}
                                                {form.mode === "BRAND" && (
                                                    <Col md={6}>
                                                        <Form.Label>Brand</Form.Label>
                                                        <Form.Select
                                                            value={form.brand}
                                                            onChange={(e) => update("brand", e.target.value)}
                                                        >
                                                            <option value="">Select a brand</option>
                                                            {brands.map((brand) => (
                                                                <option key={brand._id} value={brand._id}>
                                                                    {brand.name}
                                                                </option>
                                                            ))}
                                                        </Form.Select>
                                                    </Col>
                                                )}
                                                {form.mode === "COLLECTION" && (
                                                    <Col md={6}>
                                                        <Form.Label>Collection</Form.Label>
                                                        <Form.Select
                                                            value={form.productCollection}
                                                            onChange={(e) => update("productCollection", e.target.value)}
                                                        >
                                                            <option value="">Select a collection</option>
                                                            {collections.map((collection) => (
                                                                <option key={collection._id} value={collection._id}>
                                                                    {collection.name} ({collection.key})
                                                                </option>
                                                            ))}
                                                        </Form.Select>
                                                        <Form.Text>
                                                            Manage collections under Products → Collections.
                                                        </Form.Text>
                                                    </Col>
                                                )}
                                                {form.mode === "MANUAL" && (
                                                    <Col md={12}>
                                                        <Form.Label>Hand-picked products (in display order)</Form.Label>
                                                        <div className="cms-chip-list">
                                                            {form.products.length === 0 && (
                                                                <span className="app-muted small">No products selected.</span>
                                                            )}
                                                            {form.products.map((product) => (
                                                                <span key={product._id} className="cms-chip">
                                                                    {product.name}
                                                                    <button
                                                                        type="button"
                                                                        aria-label={`Remove ${product.name}`}
                                                                        onClick={() =>
                                                                            update(
                                                                                "products",
                                                                                form.products.filter((p) => p._id !== product._id),
                                                                            )
                                                                        }
                                                                    >
                                                                        <FiX size={12} />
                                                                    </button>
                                                                </span>
                                                            ))}
                                                        </div>
                                                        <div className="cms-product-search">
                                                            <Form.Control
                                                                placeholder="Search products to add…"
                                                                value={productQuery}
                                                                onChange={(e) => setProductQuery(e.target.value)}
                                                            />
                                                            {productQuery.trim() && productResults.length > 0 && (
                                                                <ul className="cms-product-results">
                                                                    {productResults.map((product) => (
                                                                        <li key={product._id}>
                                                                            <button type="button" onClick={() => addProduct(product)}>
                                                                                {product.name}
                                                                                <span className="app-muted small">
                                                                                    {Number(product.price || 0).toFixed(2)}
                                                                                </span>
                                                                            </button>
                                                                        </li>
                                                                    ))}
                                                                </ul>
                                                            )}
                                                        </div>
                                                    </Col>
                                                )}
                                            </Row>
                                            <p className="app-muted small mt-3 mb-0">
                                                Products are pulled live from the catalog (active products only).
                                            </p>
                                        </div>
                                    )}

                                    {itemsMeta && (
                                        <div className="app-table-card mt-3">
                                            <div className="app-table-toolbar">
                                                <span>
                                                    {itemsMeta.label}: <strong>{itemCount}</strong>
                                                    {itemsMeta.max ? ` / ${itemsMeta.max}` : ""}
                                                    <span className="app-muted small ms-2">{itemsMeta.hint}</span>
                                                </span>
                                                <CommonButton
                                                    type="button"
                                                    className="Common_add_button"
                                                    disabled={!canAddItem}
                                                    onClick={() => setItemModal({ open: true })}
                                                    leftIcon={<FiPlus size={16} />}
                                                >
                                                    Add
                                                </CommonButton>
                                            </div>
                                            <div className="table-responsive">
                                                <Table hover className="app-table align-middle mb-0">
                                                    <thead>
                                                        <tr>
                                                            <th style={{ width: 90 }}>Order</th>
                                                            {(itemsMeta.fields.includes("image") ||
                                                                itemsMeta.fields.includes("secondaryImage")) && <th>Preview</th>}
                                                            <th>{itemsMeta.labels?.title ?? "Title"}</th>
                                                            <th>Details</th>
                                                            <th>Status</th>
                                                            <th className="text-end">Actions</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {section.items.length === 0 ? (
                                                            <tr>
                                                                <td colSpan={6} className="app-table-empty">
                                                                    Nothing here yet.
                                                                </td>
                                                            </tr>
                                                        ) : (
                                                            section.items.map((item, index) => {
                                                                const preview = itemPreview(item);
                                                                const category =
                                                                    item.category && typeof item.category === "object"
                                                                        ? item.category.name
                                                                        : "";
                                                                return (
                                                                    <tr key={item._id}>
                                                                        <td>
                                                                            <div className="cms-order-buttons">
                                                                                <button
                                                                                    type="button"
                                                                                    aria-label="Move up"
                                                                                    disabled={busy || index === 0}
                                                                                    onClick={() => moveItem(index, -1)}
                                                                                >
                                                                                    <FiArrowUp size={14} />
                                                                                </button>
                                                                                <button
                                                                                    type="button"
                                                                                    aria-label="Move down"
                                                                                    disabled={busy || index === section.items.length - 1}
                                                                                    onClick={() => moveItem(index, 1)}
                                                                                >
                                                                                    <FiArrowDown size={14} />
                                                                                </button>
                                                                            </div>
                                                                        </td>
                                                                        {(itemsMeta.fields.includes("image") ||
                                                                            itemsMeta.fields.includes("secondaryImage")) && (
                                                                            <td>
                                                                                {preview ? (
                                                                                    // eslint-disable-next-line @next/next/no-img-element
                                                                                    <img src={preview} alt="" className="cms-table-thumb" />
                                                                                ) : (
                                                                                    <span className="app-muted">—</span>
                                                                                )}
                                                                            </td>
                                                                        )}
                                                                        <td>
                                                                            <strong>{item.title || "—"}</strong>
                                                                            {item.titleAr && (
                                                                                <div className="app-muted small" dir="rtl">
                                                                                    {item.titleAr}
                                                                                </div>
                                                                            )}
                                                                        </td>
                                                                        <td className="app-muted small">
                                                                            {[
                                                                                item.tagline && `Tagline: ${item.tagline}`,
                                                                                itemsMeta.fields.includes("badge") && item.badge && `${itemsMeta.labels?.badge ?? "Badge"}: ${item.badge}`,
                                                                                item.subtitle,
                                                                                item.logoUrl && "Logo",
                                                                                item.backgroundVideoUrl && "Background video",
                                                                                category && `Category: ${category}`,
                                                                                item.rating != null && `★ ${item.rating}`,
                                                                                item.linkUrl,
                                                                            ]
                                                                                .filter(Boolean)
                                                                                .join(" · ") || "—"}
                                                                        </td>
                                                                        <td>
                                                                            <span
                                                                                className={`cms-status-pill ${item.isActive !== false ? "is-on" : "is-off"}`}
                                                                            >
                                                                                {item.isActive !== false ? "Visible" : "Hidden"}
                                                                            </span>
                                                                        </td>
                                                                        <td>
                                                                            <div className="role-actions">
                                                                                <CommonButton
                                                                                    type="button"
                                                                                    className="action-btn edit-btn"
                                                                                    aria-label="Edit item"
                                                                                    onClick={() => setItemModal({ open: true, item })}
                                                                                >
                                                                                    <FiEdit2 size={16} />
                                                                                </CommonButton>
                                                                                <CommonButton
                                                                                    type="button"
                                                                                    className="action-btn delete-btn"
                                                                                    aria-label="Delete item"
                                                                                    disabled={busy}
                                                                                    onClick={() => setDeleteItem(item)}
                                                                                >
                                                                                    <FiTrash2 size={16} />
                                                                                </CommonButton>
                                                                            </div>
                                                                        </td>
                                                                    </tr>
                                                                );
                                                            })
                                                        )}
                                                    </tbody>
                                                </Table>
                                            </div>
                                        </div>
                                    )}

                                    {section.type === "NEWSLETTER" && (
                                        <>
                                            <h2 className="cms-subheading">Subscribers</h2>
                                            <NewsletterSubscribers />
                                        </>
                                    )}

                                    {itemsMeta && itemModal.open && (
                                        <SectionItemModal
                                            key={itemModal.item?._id ?? "new"}
                                            sectionId={section._id}
                                            meta={meta}
                                            item={itemModal.item}
                                            categories={categories}
                                            onHide={() => setItemModal({ open: false })}
                                            onSaved={() => {
                                                setItemModal({ open: false });
                                                load(false);
                                            }}
                                        />
                                    )}
                                </>
                            )}
                        </div>
                    </Col>
                </Row>
            </Container>

            <Modal show={Boolean(deleteItem)} onHide={() => setDeleteItem(null)} centered>
                <Modal.Header closeButton>
                    <Modal.Title>Delete item</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    Delete &quot;{deleteItem?.title || "this item"}&quot;? Uploaded images will be removed too.
                </Modal.Body>
                <Modal.Footer>
                    <div className="role-modal-actions">
                        <button type="button" className="role-btn role-btn-close" onClick={() => setDeleteItem(null)}>
                            Cancel
                        </button>
                        <button type="button" className="role-btn role-btn-create delete-btn" onClick={confirmDeleteItem}>
                            Delete
                        </button>
                    </div>
                </Modal.Footer>
            </Modal>
        </div>
    );
};

export default LandingSectionEditor;
