"use client";

import { useState, type FormEvent } from "react";
import { Col, Form, Modal, Row } from "react-bootstrap";
import { errorMessage, useAuthConfig } from "../../website/landing-page/cmsApi";
import {
  SORT_LABELS,
  createCollection,
  updateCollection,
  type CollectionInput,
  type CollectionSort,
  type ProductCollection,
} from "./collectionsApi";

// Mirrors toCollectionKey on the server so the preview matches what gets saved.
export const toKey = (value: string) =>
  value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

interface Props {
  collection?: ProductCollection;
  onHide: () => void;
  onSaved: (collection: ProductCollection, created: boolean) => void;
}

// Mount with a `key` per collection so the form resets.
export default function CollectionFormModal({ collection, onHide, onSaved }: Props) {
  const authConfig = useAuthConfig();
  const [form, setForm] = useState<Required<CollectionInput>>({
    name: collection?.name ?? "",
    nameAr: collection?.nameAr ?? "",
    key: collection?.key ?? "",
    description: collection?.description ?? "",
    descriptionAr: collection?.descriptionAr ?? "",
    isActive: collection?.isActive ?? true,
    showOnHome: collection?.showOnHome ?? true,
    homeLimit: collection?.homeLimit ?? 12,
    layout: collection?.layout ?? "carousel",
    sort: collection?.sort ?? "newest",
  });
  // New collections derive their key from the name until the key is edited by hand.
  const [keyTouched, setKeyTouched] = useState(Boolean(collection));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = <K extends keyof CollectionInput>(field: K, value: Required<CollectionInput>[K]) =>
    setForm((current) => ({ ...current, [field]: value }));

  const key = keyTouched ? toKey(form.key) : toKey(form.name);
  const keyChanged = Boolean(collection && key !== collection.key);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Name is required.");
      return;
    }
    if (!key) {
      setError("The key needs at least one letter or number.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const body = { ...form, name: form.name.trim(), key, homeLimit: Number(form.homeLimit) || 12 };
      const saved = collection
        ? await updateCollection(authConfig, collection._id, body)
        : await createCollection(authConfig, body);
      onSaved(saved, !collection);
    } catch (saveError) {
      setError(errorMessage(saveError, "Failed to save the collection."));
      setSaving(false);
    }
  };

  return (
    <Modal show onHide={saving ? undefined : onHide} centered size="lg">
      <Form onSubmit={submit} noValidate>
        <Modal.Header closeButton={!saving}>
          <Modal.Title>{collection ? `Edit “${collection.name}”` : "New collection"}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {error && (
            <div className="app-alert is-error mb-3" role="alert">
              {error}
            </div>
          )}

          <Row className="g-3">
            <Col md={6}>
              <Form.Label htmlFor="collection-name">Name (English)</Form.Label>
              <Form.Control
                id="collection-name"
                value={form.name}
                maxLength={80}
                placeholder="e.g. New Arrival"
                autoFocus
                onChange={(event) => set("name", event.target.value)}
              />
            </Col>
            <Col md={6}>
              <Form.Label htmlFor="collection-name-ar">Name (Arabic)</Form.Label>
              <Form.Control
                id="collection-name-ar"
                dir="rtl"
                value={form.nameAr}
                maxLength={80}
                onChange={(event) => set("nameAr", event.target.value)}
              />
            </Col>
            <Col md={12}>
              <Form.Label htmlFor="collection-key">Unique key</Form.Label>
              <Form.Control
                id="collection-key"
                value={keyTouched ? form.key : key}
                maxLength={60}
                placeholder="new-arrival"
                onChange={(event) => {
                  setKeyTouched(true);
                  set("key", event.target.value);
                }}
              />
              <Form.Text>
                Saved as <code>{key || "…"}</code> · storefront page <code>/store/collection/{key || "…"}</code>
              </Form.Text>
              {keyChanged && (
                <Form.Text className="d-block text-warning-emphasis">
                  Changing the key changes this collection&apos;s page address; update any links that use the old one.
                </Form.Text>
              )}
            </Col>
            <Col md={6}>
              <Form.Label htmlFor="collection-description">Subtitle (English)</Form.Label>
              <Form.Control
                id="collection-description"
                as="textarea"
                rows={2}
                maxLength={300}
                value={form.description}
                onChange={(event) => set("description", event.target.value)}
              />
            </Col>
            <Col md={6}>
              <Form.Label htmlFor="collection-description-ar">Subtitle (Arabic)</Form.Label>
              <Form.Control
                id="collection-description-ar"
                as="textarea"
                dir="rtl"
                rows={2}
                maxLength={300}
                value={form.descriptionAr}
                onChange={(event) => set("descriptionAr", event.target.value)}
              />
            </Col>
            <Col md={4}>
              <Form.Label htmlFor="collection-sort">Product order</Form.Label>
              <Form.Select
                id="collection-sort"
                value={form.sort}
                onChange={(event) => set("sort", event.target.value as CollectionSort)}
              >
                {(Object.keys(SORT_LABELS) as CollectionSort[]).map((sort) => (
                  <option key={sort} value={sort}>
                    {SORT_LABELS[sort]}
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col md={4}>
              <Form.Label htmlFor="collection-layout">Home page layout</Form.Label>
              <Form.Select
                id="collection-layout"
                value={form.layout}
                onChange={(event) => set("layout", event.target.value as "carousel" | "grid")}
              >
                <option value="carousel">Carousel (one row)</option>
                <option value="grid">Grid</option>
              </Form.Select>
            </Col>
            <Col md={4}>
              <Form.Label htmlFor="collection-limit">Products on home page</Form.Label>
              <Form.Control
                id="collection-limit"
                type="number"
                min={1}
                max={50}
                value={form.homeLimit}
                onChange={(event) => set("homeLimit", Number(event.target.value))}
              />
            </Col>
            <Col md={6}>
              <Form.Check
                type="switch"
                id="collection-active"
                label="Active (visible in the store)"
                checked={form.isActive}
                onChange={(event) => set("isActive", event.target.checked)}
              />
            </Col>
            <Col md={6}>
              <Form.Check
                type="switch"
                id="collection-home"
                label="Show as a row on the home page"
                checked={form.showOnHome}
                disabled={!form.isActive}
                onChange={(event) => set("showOnHome", event.target.checked)}
              />
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <div className="role-modal-actions">
            <button type="button" className="role-btn role-btn-close" onClick={onHide} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="role-btn role-btn-create" disabled={saving}>
              {saving ? "Saving…" : collection ? "Save changes" : "Create collection"}
            </button>
          </div>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
