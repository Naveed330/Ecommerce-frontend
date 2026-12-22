"use client";

import { useCallback, useEffect, useState } from "react";
import { Col, Container, Modal, Row, Table } from "react-bootstrap";
import {
  FiArrowDown,
  FiArrowUp,
  FiEdit2,
  FiExternalLink,
  FiEye,
  FiEyeOff,
  FiHome,
  FiLayers,
  FiPackage,
  FiPlus,
  FiTrash2,
} from "react-icons/fi";
import Sidebar from "@/components/sidebar/Sidebar";
import CommonButton from "@/components/commonButton/CommonButton";
import { errorMessage, useAuthConfig } from "../../website/landing-page/cmsApi";
import CollectionFormModal from "./CollectionFormModal";
import CollectionProductsModal from "./CollectionProductsModal";
import {
  SORT_LABELS,
  deleteCollection,
  listCollections,
  reorderCollections,
  seedDefaultCollections,
  updateCollection,
  type ProductCollection,
} from "./collectionsApi";
import "../../roles/userRolesStyle.css";
import "../../website/website-cms.css";
import "./collections.css";

type FormState = { collection?: ProductCollection } | null;

export default function ProductCollectionsPage() {
  const authConfig = useAuthConfig();
  const [collections, setCollections] = useState<ProductCollection[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState<FormState>(null);
  const [productsFor, setProductsFor] = useState<ProductCollection | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductCollection | null>(null);

  const reload = useCallback(async () => {
    try {
      setCollections(await listCollections(authConfig));
      setError("");
    } catch (loadError) {
      setError(errorMessage(loadError, "Failed to load collections."));
    } finally {
      setLoaded(true);
    }
  }, [authConfig]);

  useEffect(() => {
    let cancelled = false;
    listCollections(authConfig)
      .then((list) => {
        if (!cancelled) setCollections(list);
      })
      .catch((loadError) => {
        if (!cancelled) setError(errorMessage(loadError, "Failed to load collections."));
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [authConfig]);

  const run = async (action: () => Promise<unknown>, message: string, fallback: string) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      await reload();
      setNotice(message);
    } catch (actionError) {
      setError(errorMessage(actionError, fallback));
    } finally {
      setBusy(false);
    }
  };

  const toggle = (collection: ProductCollection, field: "isActive" | "showOnHome") =>
    run(
      () => updateCollection(authConfig, collection._id, { [field]: !collection[field] }),
      `${collection.name} updated.`,
      "Failed to update the collection.",
    );

  const move = (index: number, direction: -1 | 1) => {
    const ids = collections.map((collection) => collection._id);
    const target = index + direction;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    void run(() => reorderCollections(authConfig, ids), "Order saved.", "Failed to reorder collections.");
  };

  const confirmDelete = () => {
    const target = deleteTarget;
    if (!target) return;
    setDeleteTarget(null);
    void run(
      () => deleteCollection(authConfig, target._id),
      `“${target.name}” deleted. Its products were kept.`,
      "Failed to delete the collection.",
    );
  };

  return (
    <Container fluid className="p-0">
      <Row className="g-0">
        <Col md={2} lg={2} className="p-0">
          <Sidebar />
        </Col>
        <Col md={10} lg={10} className="p-0">
          <div className="user-roles-content mt-3">
            <div className="page-header">
              <div className="page-header-content">
                <h1>Collections</h1>
                <p>
                  Group products under a unique key such as <code>new-arrival</code>, <code>recommended</code> or{" "}
                  <code>packages</code>. Each active collection becomes a product row on the home page and has its own
                  page in the store.
                </p>
              </div>
              <CommonButton
                type="button"
                className="Common_add_button"
                leftIcon={<FiPlus size={16} />}
                onClick={() => setForm({})}
              >
                New collection
              </CommonButton>
            </div>

            {error && (
              <div className="app-alert is-error" role="alert">
                {error}
              </div>
            )}
            {notice && !error && (
              <div className="app-alert is-success" role="status">
                {notice}
              </div>
            )}

            <div className="app-table-card mt-3">
              {loaded && collections.length === 0 && !error ? (
                <div className="collection-empty-state">
                  <FiLayers size={30} />
                  <h2>No collections yet</h2>
                  <p>Start with the standard storefront rows, then tag products with them.</p>
                  <CommonButton
                    type="button"
                    className="Common_add_button"
                    loading={busy}
                    onClick={() =>
                      run(
                        () => seedDefaultCollections(authConfig),
                        "New Arrival, Recommended and Packages created.",
                        "Failed to create the default collections.",
                      )
                    }
                  >
                    Create New Arrival, Recommended &amp; Packages
                  </CommonButton>
                </div>
              ) : (
                <div className="table-responsive">
                  <Table hover className="app-table align-middle mb-0">
                    <thead>
                      <tr>
                        <th style={{ width: 70 }}>Order</th>
                        <th>Collection</th>
                        <th>Key</th>
                        <th>Products</th>
                        <th>Sorting</th>
                        <th>Visibility</th>
                        <th className="text-end">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {!loaded ? (
                        <tr>
                          <td colSpan={7} className="app-table-empty">
                            Loading…
                          </td>
                        </tr>
                      ) : (
                        collections.map((collection, index) => (
                          <tr key={collection._id} className={collection.isActive ? undefined : "collection-row-inactive"}>
                            <td>
                              <div className="cms-order-buttons">
                                <button type="button" aria-label="Move up" disabled={busy || index === 0} onClick={() => move(index, -1)}>
                                  <FiArrowUp />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Move down"
                                  disabled={busy || index === collections.length - 1}
                                  onClick={() => move(index, 1)}
                                >
                                  <FiArrowDown />
                                </button>
                              </div>
                            </td>
                            <td>
                              <strong>{collection.name}</strong>
                              {collection.nameAr && (
                                <span className="app-muted d-block small" dir="rtl">
                                  {collection.nameAr}
                                </span>
                              )}
                            </td>
                            <td>
                              <code>{collection.key}</code>
                            </td>
                            <td>
                              <button type="button" className="collection-count" onClick={() => setProductsFor(collection)}>
                                <FiPackage size={13} /> {collection.productCount}
                                {collection.activeProductCount !== collection.productCount && (
                                  <span className="app-muted"> ({collection.activeProductCount} active)</span>
                                )}
                              </button>
                            </td>
                            <td className="app-muted small">{SORT_LABELS[collection.sort]}</td>
                            <td>
                              <div className="collection-pills">
                                <button
                                  type="button"
                                  className={`cms-status-pill ${collection.isActive ? "is-on" : "is-off"}`}
                                  disabled={busy}
                                  onClick={() => toggle(collection, "isActive")}
                                  title="Toggle store visibility"
                                >
                                  {collection.isActive ? <FiEye size={11} /> : <FiEyeOff size={11} />}{" "}
                                  {collection.isActive ? "Active" : "Hidden"}
                                </button>
                                <button
                                  type="button"
                                  className={`cms-status-pill ${collection.isActive && collection.showOnHome ? "is-on" : "is-off"}`}
                                  disabled={busy || !collection.isActive}
                                  onClick={() => toggle(collection, "showOnHome")}
                                  title="Toggle the home page row"
                                >
                                  <FiHome size={11} /> {collection.showOnHome ? "On home" : "Not on home"}
                                </button>
                              </div>
                            </td>
                            <td>
                              <div className="role-actions justify-content-end">
                                <a
                                  className="action-btn view-btn"
                                  href={`/store/collection/${collection.key}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  title="View in store"
                                  aria-label={`View ${collection.name} in the store`}
                                >
                                  <FiExternalLink size={16} />
                                </a>
                                <CommonButton
                                  type="button"
                                  className="action-btn view-btn"
                                  title="Manage products"
                                  aria-label={`Manage products in ${collection.name}`}
                                  onClick={() => setProductsFor(collection)}
                                >
                                  <FiPackage size={16} />
                                </CommonButton>
                                <CommonButton
                                  type="button"
                                  className="action-btn edit-btn"
                                  title="Edit"
                                  aria-label={`Edit ${collection.name}`}
                                  onClick={() => setForm({ collection })}
                                >
                                  <FiEdit2 size={16} />
                                </CommonButton>
                                <CommonButton
                                  type="button"
                                  className="action-btn delete-btn"
                                  title="Delete"
                                  aria-label={`Delete ${collection.name}`}
                                  disabled={busy}
                                  onClick={() => setDeleteTarget(collection)}
                                >
                                  <FiTrash2 size={16} />
                                </CommonButton>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </Table>
                </div>
              )}
            </div>
          </div>
        </Col>
      </Row>

      {form && (
        <CollectionFormModal
          key={form.collection?._id ?? "new"}
          collection={form.collection}
          onHide={() => setForm(null)}
          onSaved={(saved, created) => {
            setForm(null);
            void reload().then(() => {
              setNotice(created ? `“${saved.name}” created. Add products to it next.` : `“${saved.name}” saved.`);
              if (created) setProductsFor(saved);
            });
          }}
        />
      )}

      {productsFor && (
        <CollectionProductsModal
          key={productsFor._id}
          collection={productsFor}
          onHide={() => setProductsFor(null)}
          onSaved={(count) => {
            const name = productsFor.name;
            setProductsFor(null);
            void reload().then(() => setNotice(`${name} now has ${count} product${count === 1 ? "" : "s"}.`));
          }}
        />
      )}

      <Modal show={Boolean(deleteTarget)} onHide={() => setDeleteTarget(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Delete collection</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          Delete <strong>{deleteTarget?.name}</strong> (<code>{deleteTarget?.key}</code>)? Its{" "}
          {deleteTarget?.productCount ?? 0} product(s) are kept but removed from this collection, and its home-page
          row and store page disappear.
        </Modal.Body>
        <Modal.Footer>
          <div className="role-modal-actions">
            <button type="button" className="role-btn role-btn-close" onClick={() => setDeleteTarget(null)}>
              Cancel
            </button>
            <button type="button" className="role-btn role-btn-delete" onClick={confirmDelete}>
              Delete
            </button>
          </div>
        </Modal.Footer>
      </Modal>
    </Container>
  );
}
