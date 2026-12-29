"use client";

import React, { useEffect, useId, useMemo, useState } from "react";
import axios from "axios";
import { Col, Form, Modal, Row } from "react-bootstrap";
import {
    ITEM_FIELD_LABELS,
    refId,
    type ItemFieldKey,
    type LandingItem,
    type NamedRef,
    type SectionTypeMeta,
} from "../landingPageTypes";
import { LANDING_API, errorMessage, useAuthConfig } from "./cmsApi";

type TextField = "title" | "subtitle" | "description" | "badge" | "buttonLabel" | "tagline";
const TEXT_FIELDS: TextField[] = ["tagline", "title", "subtitle", "description", "badge", "buttonLabel"];

type FormState = Record<TextField | `${TextField}Ar` | "linkUrl" | "rating" | "category", string> & {
    isActive: boolean;
};

const toFormState = (item?: LandingItem): FormState => ({
    title: item?.title ?? "",
    titleAr: item?.titleAr ?? "",
    subtitle: item?.subtitle ?? "",
    subtitleAr: item?.subtitleAr ?? "",
    description: item?.description ?? "",
    descriptionAr: item?.descriptionAr ?? "",
    badge: item?.badge ?? "",
    badgeAr: item?.badgeAr ?? "",
    tagline: item?.tagline ?? "",
    taglineAr: item?.taglineAr ?? "",
    buttonLabel: item?.buttonLabel ?? "",
    buttonLabelAr: item?.buttonLabelAr ?? "",
    linkUrl: item?.linkUrl ?? "",
    rating: item?.rating === null || item?.rating === undefined ? "" : String(item.rating),
    category: refId(item?.category),
    isActive: item?.isActive !== false,
});

interface ImageInputProps {
    video?: boolean;
    label: string;
    currentUrl?: string | null;
    file: File | null;
    removed: boolean;
    onFile: (file: File | null) => void;
    onRemove: (removed: boolean) => void;
    hint?: string;
}

export const ImageInput = ({ label, currentUrl, file, removed, onFile, onRemove, video = false, hint }: ImageInputProps) => {
    const id = useId();
    const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);

    useEffect(
        () => () => {
            if (preview) URL.revokeObjectURL(preview);
        },
        [preview],
    );

    const shown = preview || (!removed ? currentUrl : null);

    return (
        <Form.Group className="mb-3" controlId={id}>
            <Form.Label>{label}</Form.Label>
            <div className="cms-image-input">
                {shown && video ? (
                    <video src={shown} controls preload="metadata" className="cms-image-preview" />
                ) : shown ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={shown} alt="" className="cms-image-preview" />
                ) : (
                    <span className="cms-image-preview is-empty">No {video ? "video" : "image"}</span>
                )}
                <div className="flex-grow-1">
                    <Form.Control
                        type="file"
                        accept={video ? "video/mp4,video/webm" : "image/*"}
                        onChange={(e) => onFile((e.target as HTMLInputElement).files?.[0] ?? null)}
                    />
                    {currentUrl && !file && (
                        <Form.Check
                            id={`${id}-remove`}
                            className="mt-2"
                            type="checkbox"
                            label={`Remove current ${video ? "video" : "image"}`}
                            checked={removed}
                            onChange={(e) => onRemove(e.target.checked)}
                        />
                    )}
                    {video && <Form.Text>MP4 or WebM, up to 50 MB. Muted, looping background; the background image is its poster and reduced-motion fallback. Remove the video to show only the image.</Form.Text>}
                    {hint && <Form.Text className="d-block">{hint}</Form.Text>}
                </div>
            </div>
        </Form.Group>
    );
};

interface SectionItemModalProps {
    sectionId: string;
    meta: SectionTypeMeta;
    item?: LandingItem;
    categories: NamedRef[];
    onHide: () => void;
    onSaved: () => void;
}

// Mount with a `key` per item so the form state resets whenever a different item is opened.
const SectionItemModal = ({ sectionId, meta, item, categories, onHide, onSaved }: SectionItemModalProps) => {
    const authConfig = useAuthConfig();
    const [form, setForm] = useState<FormState>(() => toFormState(item));
    const [image, setImage] = useState<File | null>(null);
    const [secondaryImage, setSecondaryImage] = useState<File | null>(null);
    const [logo, setLogo] = useState<File | null>(null);
    const [backgroundVideo, setBackgroundVideo] = useState<File | null>(null);
    const [removeImage, setRemoveImage] = useState(false);
    const [removeSecondaryImage, setRemoveSecondaryImage] = useState(false);
    const [removeLogo, setRemoveLogo] = useState(false);
    const [removeBackgroundVideo, setRemoveBackgroundVideo] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const fields = meta.items?.fields ?? [];
    const has = (field: ItemFieldKey) => fields.includes(field);
    const labelFor = (field: ItemFieldKey) => meta.items?.labels?.[field] ?? ITEM_FIELD_LABELS[field];
    const set = (key: keyof FormState, value: string | boolean) => setForm((prev) => ({ ...prev, [key]: value }));

    const save = async () => {
        const invalidImage = [image, secondaryImage, logo].find((file) => file && !file.type.startsWith("image/"));
        if (invalidImage) {
            setError("Background, product and logo uploads must be images.");
            return;
        }
        if (backgroundVideo && (!["video/mp4", "video/webm"].includes(backgroundVideo.type) || backgroundVideo.size > 50 * 1024 * 1024)) {
            setError("Background video must be MP4 or WebM and 50 MB or smaller.");
            return;
        }
        setSaving(true);
        setError("");
        try {
            const body = new FormData();
            TEXT_FIELDS.filter(has).forEach((field) => {
                body.append(field, form[field]);
                body.append(`${field}Ar`, form[`${field}Ar`]);
            });
            if (has("linkUrl")) body.append("linkUrl", form.linkUrl.trim());
            if (has("rating")) body.append("rating", form.rating);
            if (has("category")) body.append("category", form.category);
            body.append("isActive", String(form.isActive));
            if (image) body.append("image", image);
            if (secondaryImage) body.append("secondaryImage", secondaryImage);
            if (logo) body.append("logo", logo);
            if (backgroundVideo) body.append("backgroundVideo", backgroundVideo);
            if (removeImage && !image) body.append("removeImage", "true");
            if (removeSecondaryImage && !secondaryImage) body.append("removeSecondaryImage", "true");
            if (removeLogo && !logo) body.append("removeLogo", "true");
            if (removeBackgroundVideo && !backgroundVideo) body.append("removeBackgroundVideo", "true");

            const base = `${LANDING_API()}/sections/${sectionId}/items`;
            if (item) await axios.patch(`${base}/${item._id}`, body, authConfig);
            else await axios.post(base, body, authConfig);
            onSaved();
        } catch (err) {
            setError(errorMessage(err, "Failed to save item."));
        } finally {
            setSaving(false);
        }
    };

    const singular = meta.items?.label.replace(/s$/, "") ?? "Item";

    return (
        <Modal show onHide={onHide} centered size="lg">
            <Modal.Header closeButton>
                <Modal.Title>{item ? `Edit ${singular.toLowerCase()}` : `Add ${singular.toLowerCase()}`}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {error && (
                    <div className="app-alert is-error mb-3" role="alert">
                        {error}
                    </div>
                )}

                {TEXT_FIELDS.filter(has).map((field) => {
                    const multiline = field === "description" || field === "subtitle";
                    const arField = `${field}Ar` as const;
                    return (
                        <Row key={field} className="g-3 mb-3">
                            <Col md={6}>
                                <Form.Label htmlFor={`cms-item-${field}`}>{labelFor(field)} (English)</Form.Label>
                                {multiline ? (
                                    <Form.Control
                                        id={`cms-item-${field}`}
                                        as="textarea"
                                        rows={3}
                                        value={form[field]}
                                        onChange={(e) => set(field, e.target.value)}
                                    />
                                ) : (
                                    <Form.Control id={`cms-item-${field}`} value={form[field]} onChange={(e) => set(field, e.target.value)} />
                                )}
                            </Col>
                            <Col md={6}>
                                <Form.Label htmlFor={`cms-item-${arField}`}>{labelFor(field)} (Arabic)</Form.Label>
                                {multiline ? (
                                    <Form.Control
                                        id={`cms-item-${arField}`}
                                        as="textarea"
                                        dir="rtl"
                                        rows={3}
                                        value={form[arField]}
                                        onChange={(e) => set(arField, e.target.value)}
                                    />
                                ) : (
                                    <Form.Control
                                        id={`cms-item-${arField}`}
                                        dir="rtl"
                                        value={form[arField]}
                                        onChange={(e) => set(arField, e.target.value)}
                                    />
                                )}
                            </Col>
                        </Row>
                    );
                })}

                <Row className="g-3">
                    {has("logo") && (
                        <Col md={6}>
                            <ImageInput
                                label={labelFor("logo")}
                                currentUrl={item?.logoUrl}
                                file={logo}
                                removed={removeLogo}
                                onFile={setLogo}
                                onRemove={setRemoveLogo}
                            />
                        </Col>
                    )}
                    {has("backgroundVideo") && (
                        <Col md={6}>
                            <ImageInput
                                video
                                label={labelFor("backgroundVideo")}
                                currentUrl={item?.backgroundVideoUrl}
                                file={backgroundVideo}
                                removed={removeBackgroundVideo}
                                onFile={setBackgroundVideo}
                                onRemove={setRemoveBackgroundVideo}
                            />
                        </Col>
                    )}
                    {has("linkUrl") && (
                        <Col md={has("category") || has("rating") ? 6 : 12}>
                            <Form.Group className="mb-3">
                                <Form.Label>{labelFor("linkUrl")}</Form.Label>
                                <Form.Control
                                    value={form.linkUrl}
                                    placeholder="/store/category/perfumes"
                                    onChange={(e) => set("linkUrl", e.target.value)}
                                />
                                <Form.Text>Starts with /, #, https://, mailto: or tel:</Form.Text>
                            </Form.Group>
                        </Col>
                    )}
                    {has("category") && (
                        <Col md={6}>
                            <Form.Group className="mb-3">
                                <Form.Label>{labelFor("category")}</Form.Label>
                                <Form.Select value={form.category} onChange={(e) => set("category", e.target.value)}>
                                    <option value="">Newest products (any category)</option>
                                    {categories.map((category) => (
                                        <option key={category._id} value={category._id}>
                                            {category.name}
                                        </option>
                                    ))}
                                </Form.Select>
                            </Form.Group>
                        </Col>
                    )}
                    {has("rating") && (
                        <Col md={6}>
                            <Form.Group className="mb-3">
                                <Form.Label>{labelFor("rating")}</Form.Label>
                                <Form.Control
                                    type="number"
                                    min={0}
                                    max={5}
                                    step={0.5}
                                    value={form.rating}
                                    onChange={(e) => set("rating", e.target.value)}
                                />
                            </Form.Group>
                        </Col>
                    )}
                </Row>

                <Row className="g-3">
                    {has("image") && (
                        <Col md={has("secondaryImage") ? 6 : 12}>
                            <ImageInput
                                label={labelFor("image")}
                                currentUrl={item?.imageUrl}
                                file={image}
                                removed={removeImage}
                                onFile={setImage}
                                onRemove={setRemoveImage}
                            />
                        </Col>
                    )}
                    {has("secondaryImage") && (
                        <Col md={6}>
                            <ImageInput
                                label={labelFor("secondaryImage")}
                                currentUrl={item?.secondaryImageUrl}
                                file={secondaryImage}
                                removed={removeSecondaryImage}
                                onFile={setSecondaryImage}
                                onRemove={setRemoveSecondaryImage}
                            />
                        </Col>
                    )}
                </Row>

                <Form.Check
                    type="switch"
                    id="cms-item-active"
                    label="Visible on the website"
                    checked={form.isActive}
                    onChange={(e) => set("isActive", e.target.checked)}
                />
            </Modal.Body>
            <Modal.Footer>
                <div className="role-modal-actions">
                    <button type="button" className="role-btn role-btn-close" onClick={onHide}>
                        Cancel
                    </button>
                    <button type="button" className="role-btn role-btn-create" disabled={saving} onClick={save}>
                        {saving ? "Saving…" : "Save"}
                    </button>
                </div>
            </Modal.Footer>
        </Modal>
    );
};

export default SectionItemModal;
