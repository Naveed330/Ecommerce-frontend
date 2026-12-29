"use client";

import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Form, Modal } from "react-bootstrap";
import { FiArrowDown, FiArrowUp, FiPlus, FiSearch, FiX } from "react-icons/fi";
import { errorMessage, useAuthConfig } from "../../website/landing-page/cmsApi";
import {
  SORT_LABELS,
  getCollection,
  setCollectionProducts,
  type CollectionProduct,
  type ProductCollection,
} from "./collectionsApi";

interface AdminProduct {
  _id: string;
  name: string;
  slug: string;
  status: string;
  images?: { url: string; sortOrder?: number }[];
}

const firstImage = (product: AdminProduct) =>
  [...(product.images ?? [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))[0]?.url ?? null;

const Thumb = ({ src }: { src: string | null }) => (
  <span className="collection-product-thumb">
    {/* eslint-disable-next-line @next/next/no-img-element -- product images are served from the API host */}
    {src ? <img src={src} alt="" /> : null}
  </span>
);

interface Props {
  collection: ProductCollection;
  onHide: () => void;
  onSaved: (count: number) => void;
}

// Choose which products belong to a collection and, for manual sorting, their order.
export default function CollectionProductsModal({ collection, onHide, onSaved }: Props) {
  const authConfig = useAuthConfig();
  const [selected, setSelected] = useState<CollectionProduct[] | null>(null);
  const [allProducts, setAllProducts] = useState<AdminProduct[]>([]);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getCollection(authConfig, collection._id),
      axios.get<{ products: AdminProduct[] }>(`${process.env.NEXT_PUBLIC_API_URL}/products`, authConfig),
    ])
      .then(([detail, list]) => {
        if (cancelled) return;
        setSelected(detail.products);
        setAllProducts(list.data.products ?? []);
      })
      .catch((loadError) => {
        if (!cancelled) setError(errorMessage(loadError, "Failed to load products."));
      });
    return () => {
      cancelled = true;
    };
  }, [authConfig, collection._id]);

  const selectedIds = useMemo(() => new Set((selected ?? []).map((product) => product._id)), [selected]);
  const results = useMemo(() => {
    const term = search.trim().toLowerCase();
    return allProducts
      .filter((product) => !selectedIds.has(product._id))
      .filter((product) => !term || product.name.toLowerCase().includes(term))
      .slice(0, 30);
  }, [allProducts, selectedIds, search]);

  const add = (product: AdminProduct) =>
    setSelected((current) => [
      ...(current ?? []),
      { _id: product._id, name: product.name, slug: product.slug, status: product.status, image: firstImage(product) },
    ]);
  const remove = (id: string) => setSelected((current) => (current ?? []).filter((product) => product._id !== id));
  const move = (index: number, direction: -1 | 1) =>
    setSelected((current) => {
      const list = [...(current ?? [])];
      const target = index + direction;
      if (target < 0 || target >= list.length) return list;
      [list[index], list[target]] = [list[target], list[index]];
      return list;
    });

  const save = async () => {
    if (!selected) return;
    setSaving(true);
    setError("");
    try {
      const products = await setCollectionProducts(
        authConfig,
        collection._id,
        selected.map((product) => product._id),
      );
      onSaved(products.length);
    } catch (saveError) {
      setError(errorMessage(saveError, "Failed to save products."));
      setSaving(false);
    }
  };

  const manual = collection.sort === "manual";

  return (
    <Modal show onHide={saving ? undefined : onHide} centered size="xl" scrollable>
      <Modal.Header closeButton={!saving}>
        <Modal.Title>
          Products in “{collection.name}” <code className="ms-2 small">{collection.key}</code>
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {error && (
          <div className="app-alert is-error mb-3" role="alert">
            {error}
          </div>
        )}
        {!selected ? (
          !error && <p className="app-muted">Loading…</p>
        ) : (
          <div className="collection-products-layout">
            <section>
              <h3>
                In this collection <span className="app-muted">({selected.length})</span>
              </h3>
              <p className="app-muted small">
                {manual
                  ? "The storefront shows them in this order."
                  : `Shown on the storefront by “${SORT_LABELS[collection.sort]}”. Switch the collection to Manual order to arrange them.`}
              </p>
              {selected.length === 0 ? (
                <p className="collection-empty">No products yet — add some from the list on the right.</p>
              ) : (
                <ol className="collection-product-list">
                  {selected.map((product, index) => (
                    <li key={product._id}>
                      {manual && <span className="collection-product-index">{index + 1}</span>}
                      <Thumb src={product.image} />
                      <span className="collection-product-name">
                        {product.name}
                        {product.status !== "ACTIVE" && (
                          <small className="collection-product-status">{product.status.toLowerCase()}</small>
                        )}
                      </span>
                      {manual && (
                        <>
                          <button type="button" aria-label="Move up" disabled={index === 0} onClick={() => move(index, -1)}>
                            <FiArrowUp />
                          </button>
                          <button
                            type="button"
                            aria-label="Move down"
                            disabled={index === selected.length - 1}
                            onClick={() => move(index, 1)}
                          >
                            <FiArrowDown />
                          </button>
                        </>
                      )}
                      <button type="button" className="is-danger" aria-label={`Remove ${product.name}`} onClick={() => remove(product._id)}>
                        <FiX />
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section>
              <h3>Add products</h3>
              <div className="collection-search">
                <FiSearch aria-hidden="true" />
                <Form.Control
                  placeholder="Search products by name…"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="Search products"
                />
              </div>
              {results.length === 0 ? (
                <p className="collection-empty">
                  {allProducts.length ? "No more matching products." : "There are no products yet."}
                </p>
              ) : (
                <ul className="collection-product-list is-results">
                  {results.map((product) => (
                    <li key={product._id}>
                      <Thumb src={firstImage(product)} />
                      <span className="collection-product-name">
                        {product.name}
                        {product.status !== "ACTIVE" && (
                          <small className="collection-product-status">{product.status.toLowerCase()}</small>
                        )}
                      </span>
                      <button type="button" aria-label={`Add ${product.name}`} onClick={() => add(product)}>
                        <FiPlus />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </Modal.Body>
      <Modal.Footer>
        <div className="role-modal-actions">
          <button type="button" className="role-btn role-btn-close" onClick={onHide} disabled={saving}>
            Cancel
          </button>
          <button type="button" className="role-btn role-btn-create" onClick={save} disabled={saving || !selected}>
            {saving ? "Saving…" : "Save products"}
          </button>
        </div>
      </Modal.Footer>
    </Modal>
  );
}
