"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import axios from "axios";
import { Col, Container, Form, Modal, Row, Table } from "react-bootstrap";
import { FiArrowDown, FiArrowUp, FiEdit2, FiExternalLink, FiEye, FiEyeOff, FiPlus, FiTrash2 } from "react-icons/fi";
import Sidebar from "@/components/sidebar/Sidebar";
import CommonButton from "@/components/commonButton/CommonButton";
import "../../roles/userRolesStyle.css";
import "../website-cms.css";
import { landingPageSections } from "../landingPageSections";
import {
    SECTION_TYPE_META,
    SECTION_TYPES,
    type LandingSection,
    type LandingSectionType,
} from "../landingPageTypes";
import { LANDING_API, errorMessage, useAuthConfig } from "./cmsApi";

// Hero banners have their own editor with placements, scheduling and preview.
const sectionEditorHref = (section: LandingSection) =>
    section.type === "HERO_GRID" ? "/website/landing-page/hero-banner" : `/website/landing-page/section/${section._id}`;

const LandingPageCms = () => {
    const router = useRouter();
    const authConfig = useAuthConfig();
    const [sections, setSections] = useState<LandingSection[]>([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const [showAdd, setShowAdd] = useState(false);
    const [newType, setNewType] = useState<LandingSectionType>("PRODUCT_CAROUSEL");
    const [newName, setNewName] = useState("");
    const [deleteTarget, setDeleteTarget] = useState<LandingSection | null>(null);

    const fetchSections = useCallback(
        () => axios.get<{ sections: LandingSection[] }>(`${LANDING_API()}/sections`, authConfig).then(({ data }) => data.sections ?? []),
        [authConfig],
    );

    const load = useCallback(async () => {
        try {
            setSections(await fetchSections());
            setError("");
        } catch (err) {
            setError(errorMessage(err, "Failed to load landing page sections."));
        } finally {
            setLoading(false);
        }
    }, [fetchSections]);

    useEffect(() => {
        let cancelled = false;
        fetchSections()
            .then((list) => {
                if (!cancelled) setSections(list);
            })
            .catch((err) => {
                if (!cancelled) setError(errorMessage(err, "Failed to load landing page sections."));
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [fetchSections]);

    const run = async (action: () => Promise<unknown>, reload = true) => {
        setBusy(true);
        setError("");
        try {
            await action();
            if (reload) await load();
        } catch (err) {
            setError(errorMessage(err));
        } finally {
            setBusy(false);
        }
    };

    const move = (index: number, delta: number) => {
        const target = index + delta;
        if (target < 0 || target >= sections.length) return;
        const next = [...sections];
        [next[index], next[target]] = [next[target], next[index]];
        setSections(next);
        run(() => axios.put(`${LANDING_API()}/sections/reorder`, { ids: next.map((s) => s._id) }, authConfig));
    };

    const toggleActive = (section: LandingSection) =>
        run(() => axios.patch(`${LANDING_API()}/sections/${section._id}`, { isActive: !section.isActive }, authConfig));

    const saleSection = sections.find((section) => section.type === "DEAL_COUNTDOWN");
    const configureSale = async () => {
        if (saleSection) {
            router.push(sectionEditorHref(saleSection));
            return;
        }
        setBusy(true);
        setError("");
        try {
            const { data } = await axios.post<{ section: LandingSection }>(`${LANDING_API()}/sections`, {
                type: "DEAL_COUNTDOWN", name: "Sale banner", title: "Sale", titleAr: "التخفيضات",
                viewAllUrl: "/store/sale", isActive: true, productSource: { mode: "ON_SALE", limit: 10 },
            }, authConfig);
            router.push(sectionEditorHref(data.section));
        } catch (err) {
            setError(errorMessage(err, "Failed to configure the sale banner."));
        } finally {
            setBusy(false);
        }
    };

    const seedDefaults = () => run(() => axios.post(`${LANDING_API()}/sections/seed-defaults`, {}, authConfig));

    const createSection = async () => {
        setBusy(true);
        setError("");
        try {
            const { data } = await axios.post<{ section: LandingSection }>(
                `${LANDING_API()}/sections`,
                { type: newType, name: newName.trim() || SECTION_TYPE_META[newType].label, isActive: false },
                authConfig,
            );
            setShowAdd(false);
            setNewName("");
            router.push(sectionEditorHref(data.section));
        } catch (err) {
            setError(errorMessage(err));
        } finally {
            setBusy(false);
        }
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        const id = deleteTarget._id;
        setDeleteTarget(null);
        await run(() => axios.delete(`${LANDING_API()}/sections/${id}`, authConfig));
    };

    return (
        <div>
            <Container fluid className="p-0">
                <Row className="g-0">
                    <Col md={2} lg={2} className="p-0">
                        <Sidebar />
                    </Col>

                    <Col md={10} lg={10} className="p-0">
                        <div className="user-roles-content mt-3">
                            <div className="page-header">
                                <div className="page-header-content">
                                    <h1>Landing Page</h1>
                                    <p>
                                        Build the home page from sections. Reorder, hide or edit them — changes go live
                                        immediately.
                                    </p>
                                </div>
                                <div className="cms-header-actions">
                                    <Link href="/" target="_blank" className="cms-ghost-link">
                                        <FiExternalLink size={14} /> View site
                                    </Link>
                                    <CommonButton
                                        type="button"
                                        className="Common_add_button"
                                        onClick={() => setShowAdd(true)}
                                        leftIcon={<FiPlus size={16} />}
                                    >
                                        Add Section
                                    </CommonButton>
                                </div>
                            </div>

                            {error && (
                                <div className="app-alert is-error mt-3" role="alert">
                                    {error}
                                </div>
                            )}

                            <div className="sale-campaign-panel">
                                <div>
                                    <h2>Sale banner &amp; countdown</h2>
                                    <p>Discounted products appear automatically. Set a banner deadline and choose automatic or hand-picked products in the editor.</p>
                                </div>
                                <button type="button" className="role-btn role-btn-create" disabled={loading || busy} onClick={configureSale}>
                                    {saleSection ? "Manage sale banner" : "Configure sale banner"}
                                </button>
                            </div>

                            <div className="app-table-card mt-3">
                                <div className="app-table-toolbar">
                                    <span>
                                        Sections: <strong>{sections.length}</strong>
                                    </span>
                                </div>
                                <div className="table-responsive">
                                    <Table hover className="app-table align-middle mb-0">
                                        <thead>
                                            <tr>
                                                <th style={{ width: 90 }}>Order</th>
                                                <th>Section</th>
                                                <th>Type</th>
                                                <th>Content</th>
                                                <th>Status</th>
                                                <th className="text-end">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {loading ? (
                                                <tr>
                                                    <td colSpan={6} className="app-table-empty">
                                                        Loading sections…
                                                    </td>
                                                </tr>
                                            ) : sections.length === 0 && error ? (
                                                <tr>
                                                    <td colSpan={6} className="app-table-empty">
                                                        Sections could not be loaded.
                                                    </td>
                                                </tr>
                                            ) : sections.length === 0 ? (
                                                <tr>
                                                    <td colSpan={6} className="app-table-empty">
                                                        <p className="mb-2">
                                                            No sections yet — the storefront is showing its built-in
                                                            default layout.
                                                        </p>
                                                        <CommonButton
                                                            type="button"
                                                            className="Common_add_button"
                                                            onClick={seedDefaults}
                                                            loading={busy}
                                                        >
                                                            Load default layout
                                                        </CommonButton>
                                                    </td>
                                                </tr>
                                            ) : (
                                                sections.map((section, index) => {
                                                    const meta = SECTION_TYPE_META[section.type];
                                                    return (
                                                        <tr key={section._id}>
                                                            <td>
                                                                <div className="cms-order-buttons">
                                                                    <button
                                                                        type="button"
                                                                        aria-label="Move up"
                                                                        disabled={busy || index === 0}
                                                                        onClick={() => move(index, -1)}
                                                                    >
                                                                        <FiArrowUp size={14} />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        aria-label="Move down"
                                                                        disabled={busy || index === sections.length - 1}
                                                                        onClick={() => move(index, 1)}
                                                                    >
                                                                        <FiArrowDown size={14} />
                                                                    </button>
                                                                </div>
                                                            </td>
                                                            <td>
                                                                <strong>{section.name || meta?.label}</strong>
                                                                {section.title && (
                                                                    <div className="app-muted small">{section.title}</div>
                                                                )}
                                                            </td>
                                                            <td>{meta?.label ?? section.type}</td>
                                                            <td className="app-muted small">
                                                                {meta?.items
                                                                    ? `${section.items?.length ?? 0} ${meta.items.label.toLowerCase()}`
                                                                    : meta?.hasProductSource
                                                                      ? "Products from catalog"
                                                                      : "—"}
                                                            </td>
                                                            <td>
                                                                <span
                                                                    className={`cms-status-pill ${section.isActive ? "is-on" : "is-off"}`}
                                                                >
                                                                    {section.isActive ? "Visible" : "Hidden"}
                                                                </span>
                                                            </td>
                                                            <td>
                                                                <div className="role-actions">
                                                                    <CommonButton
                                                                        type="button"
                                                                        className="action-btn edit-btn"
                                                                        title={section.isActive ? "Hide" : "Show"}
                                                                        aria-label={section.isActive ? "Hide section" : "Show section"}
                                                                        disabled={busy}
                                                                        onClick={() => toggleActive(section)}
                                                                    >
                                                                        {section.isActive ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                                                                    </CommonButton>
                                                                    <CommonButton
                                                                        type="button"
                                                                        className="action-btn edit-btn"
                                                                        title="Edit"
                                                                        aria-label="Edit section"
                                                                        onClick={() =>
                                                                            router.push(sectionEditorHref(section))
                                                                        }
                                                                    >
                                                                        <FiEdit2 size={16} />
                                                                    </CommonButton>
                                                                    <CommonButton
                                                                        type="button"
                                                                        className="action-btn delete-btn"
                                                                        title="Delete"
                                                                        aria-label="Delete section"
                                                                        disabled={busy}
                                                                        onClick={() => setDeleteTarget(section)}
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

                            <h2 className="cms-subheading">Other settings</h2>
                            <div className="cms-section-grid mt-2">
                                {landingPageSections.map((section) => (
                                    <Link
                                        key={section.slug}
                                        href={`/website/landing-page/${section.slug}`}
                                        className="cms-section-card"
                                    >
                                        <h3>{section.label}</h3>
                                        <p>{section.description}</p>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    </Col>
                </Row>
            </Container>

            <Modal show={showAdd} onHide={() => setShowAdd(false)} centered>
                <Modal.Header closeButton>
                    <Modal.Title>Add section</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <Form.Group className="mb-3">
                        <Form.Label>Section type</Form.Label>
                        <Form.Select value={newType} onChange={(e) => setNewType(e.target.value as LandingSectionType)}>
                            {SECTION_TYPES.map((type) => (
                                <option key={type} value={type}>
                                    {SECTION_TYPE_META[type].label}
                                </option>
                            ))}
                        </Form.Select>
                        <Form.Text>{SECTION_TYPE_META[newType].description}</Form.Text>
                    </Form.Group>
                    <Form.Group>
                        <Form.Label>Internal name (optional)</Form.Label>
                        <Form.Control
                            value={newName}
                            placeholder={SECTION_TYPE_META[newType].label}
                            onChange={(e) => setNewName(e.target.value)}
                        />
                        <Form.Text>New sections start hidden so you can fill them in first.</Form.Text>
                    </Form.Group>
                </Modal.Body>
                <Modal.Footer>
                    <div className="role-modal-actions">
                        <button type="button" className="role-btn role-btn-close" onClick={() => setShowAdd(false)}>
                            Cancel
                        </button>
                        <button type="button" className="role-btn role-btn-create" disabled={busy} onClick={createSection}>
                            Create & edit
                        </button>
                    </div>
                </Modal.Footer>
            </Modal>

            <Modal show={Boolean(deleteTarget)} onHide={() => setDeleteTarget(null)} centered>
                <Modal.Header closeButton>
                    <Modal.Title>Delete section</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    Delete &quot;{deleteTarget?.name || (deleteTarget && SECTION_TYPE_META[deleteTarget.type]?.label)}&quot;
                    and all of its content? This cannot be undone.
                </Modal.Body>
                <Modal.Footer>
                    <div className="role-modal-actions">
                        <button type="button" className="role-btn role-btn-close" onClick={() => setDeleteTarget(null)}>
                            Cancel
                        </button>
                        <button type="button" className="role-btn role-btn-create delete-btn" onClick={confirmDelete}>
                            Delete
                        </button>
                    </div>
                </Modal.Footer>
            </Modal>
        </div>
    );
};

export default LandingPageCms;
