"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Spinner, Table } from "react-bootstrap";
import { useDispatch, useSelector } from "react-redux";
import Link from "next/link";
import {
  FiAlertCircle,
  FiBox,
  FiCheckCircle,
  FiEdit2,
  FiEye,
  FiLayers,
  FiPackage,
  FiSearch,
  FiStar,
  FiTrash2,
  FiXCircle,
} from "react-icons/fi";

import { getproducts, type Products } from "../redux/slices/productSlice";
import type { AppDispatch, RootState } from "../redux/store";
import CommonButton from "@/components/commonButton/CommonButton";
import EditProductModal from "./EditProductModal";
import DeleteProductModal from "./DeleteProductModal";
import "./productListStyle.css";
import "./collections/collections.css";

type StatusFilter = "ALL" | "ACTIVE" | "INACTIVE";

const getCategoryNames = (product: Products) =>
  (product.categories ?? [])
    .map((category) => category?.name)
    .filter(Boolean) as string[];

const AllProductsData = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { products, isLoading, error } = useSelector(
    (state: RootState) => state.products,
  );

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [collectionFilter, setCollectionFilter] = useState("");
  const [editProduct, setEditProduct] = useState<Products | null>(null);
  const [deleteProduct, setDeleteProduct] = useState<Products | null>(null);

  useEffect(() => {
    dispatch(getproducts());
  }, [dispatch]);

  const productList = useMemo(
    () => (Array.isArray(products) ? products : []),
    [products],
  );

  const stats = useMemo(
    () => ({
      total: productList.length,
      active: productList.filter((p) => p.status?.toUpperCase() === "ACTIVE")
        .length,
      inactive: productList.filter(
        (p) => p.status?.toUpperCase() === "INACTIVE",
      ).length,
      featured: productList.filter((p) => p.isFeatured).length,
    }),
    [productList],
  );

  // Collections that at least one product belongs to, for the toolbar filter.
  const collectionOptions = useMemo(() => {
    const seen = new Map<string, { _id: string; name: string }>();
    for (const product of productList) {
      for (const collection of product.collections ?? []) {
        if (collection?._id && !seen.has(collection._id)) {
          seen.set(collection._id, { _id: collection._id, name: collection.name ?? collection.key ?? "" });
        }
      }
    }
    return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [productList]);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();

    return productList.filter((product) => {
      if (
        statusFilter !== "ALL" &&
        product.status?.toUpperCase() !== statusFilter
      ) {
        return false;
      }
      if (
        collectionFilter &&
        !(product.collections ?? []).some((collection) => collection._id === collectionFilter)
      ) {
        return false;
      }
      if (!term) return true;

      return [
        product.name,
        product.brand?.name,
        product.deliveryType,
        ...getCategoryNames(product),
        ...(product.collections ?? []).flatMap((collection) => [collection.name, collection.key]),
      ]
        .filter(Boolean)
        .some((value) => (value as string).toLowerCase().includes(term));
    });
  }, [productList, search, statusFilter, collectionFilter]);

  const renderBody = () => {
    if (isLoading && productList.length === 0) {
      return (
        <tr>
          <td colSpan={6}>
            <div className="product-list-state">
              <Spinner animation="border" size="sm" />
            </div>
          </td>
        </tr>
      );
    }

    if (error && productList.length === 0) {
      return (
        <tr>
          <td colSpan={6}>
            <div className="product-list-state is-error">
              <FiAlertCircle size={22} />
              <span>{error}</span>
              <CommonButton
                type="button"
                className="product-retry-btn"
                onClick={() => dispatch(getproducts())}
              >
                Retry
              </CommonButton>
            </div>
          </td>
        </tr>
      );
    }

    if (filteredProducts.length === 0) {
      return (
        <tr>
          <td colSpan={6}>
            <div className="product-list-state">
              <FiPackage size={28} />
              <strong>No products found</strong>
              <span>
                {productList.length > 0
                  ? "Try a different search or filter."
                  : 'Click "Add Product" to create your first product.'}
              </span>
            </div>
          </td>
        </tr>
      );
    }

    return filteredProducts.map((product) => {
      const categories = getCategoryNames(product);
      const isActive = product.status?.toUpperCase() === "ACTIVE";

      return (
        <tr key={product._id}>
          <td>
            <div className="product-cell">
              <div className="product-avatar">
                {product.name?.charAt(0)?.toUpperCase() || <FiBox size={16} />}
              </div>
              <div className="product-cell-text">
                <Link
                  href={`/product/singleproductdetails/${product._id}`}
                  className="product-cell-name"
                >
                  {product.name || "-"}
                </Link>
                <span className="product-cell-meta">
                  {product.isFeatured && (
                    <span className="product-featured-tag">
                      <FiStar size={11} /> Featured
                    </span>
                  )}
                  {(product.collections ?? []).map((collection) => (
                    <span key={collection._id} className="product-collection-tag" title={collection.key}>
                      <FiLayers size={10} /> {collection.name}
                    </span>
                  ))}
                </span>
              </div>
            </div>
          </td>

          <td>
            {product.brand?.name || <span className="product-muted">-</span>}
          </td>

          <td>
            {categories.length > 0 ? (
              <div className="product-category-list">
                {categories.map((name) => (
                  <span key={name} className="product-category-chip">
                    {name}
                  </span>
                ))}
              </div>
            ) : (
              <span className="product-muted">-</span>
            )}
          </td>

          <td>
            {product.status ? (
              <span
                className={`product-status ${isActive ? "is-active" : "is-inactive"}`}
              >
                {isActive ? (
                  <FiCheckCircle size={12} />
                ) : (
                  <FiXCircle size={12} />
                )}
                {isActive ? "Active" : "Inactive"}
              </span>
            ) : (
              <span className="product-muted">-</span>
            )}
          </td>

          <td>
            <span
              className={`product-delivery-pill ${
                product.deliveryType === "EXPRESS" ? "is-express" : "is-normal"
              }`}
            >
              {product.deliveryType === "EXPRESS" ? "Express" : "Normal"}
            </span>
          </td>

          <td>
            <div className="role-actions">
              <Link
                href={`/product/singleproductdetails/${product._id}`}
                className="action-btn view-btn"
                title="View Product"
                aria-label={`View ${product.name}`}
              >
                <FiEye size={16} />
              </Link>

              <CommonButton
                type="button"
                className="action-btn edit-btn"
                title="Edit Product"
                aria-label={`Edit ${product.name}`}
                onClick={() => setEditProduct(product)}
              >
                <FiEdit2 size={16} />
              </CommonButton>

              <CommonButton
                type="button"
                className="action-btn delete-btn"
                title="Delete Product"
                aria-label={`Delete ${product.name}`}
                onClick={() => setDeleteProduct(product)}
              >
                <FiTrash2 size={16} />
              </CommonButton>
            </div>
          </td>
        </tr>
      );
    });
  };

  return (
    <div className="product-list-page">
      <div className="product-stats">
        <div className="product-stat-card">
          <span className="product-stat-icon">
            <FiPackage size={18} />
          </span>
          <div>
            <span>Total Products</span>
            <strong>{stats.total}</strong>
          </div>
        </div>
        <div className="product-stat-card">
          <span className="product-stat-icon is-active">
            <FiCheckCircle size={18} />
          </span>
          <div>
            <span>Active</span>
            <strong>{stats.active}</strong>
          </div>
        </div>
        <div className="product-stat-card">
          <span className="product-stat-icon is-inactive">
            <FiXCircle size={18} />
          </span>
          <div>
            <span>Inactive</span>
            <strong>{stats.inactive}</strong>
          </div>
        </div>
        <div className="product-stat-card">
          <span className="product-stat-icon is-featured">
            <FiStar size={18} />
          </span>
          <div>
            <span>Featured</span>
            <strong>{stats.featured}</strong>
          </div>
        </div>
      </div>

      <div className="product-table-card">
        <div className="product-toolbar">
          <div className="product-search">
            <FiSearch size={16} />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by product, brand or category"
              aria-label="Search products"
            />
          </div>

          <div
            className="product-filter"
            role="group"
            aria-label="Filter by status"
          >
            {(["ALL", "ACTIVE", "INACTIVE"] as StatusFilter[]).map((value) => (
              <button
                key={value}
                type="button"
                className={statusFilter === value ? "is-selected" : ""}
                aria-pressed={statusFilter === value}
                onClick={() => setStatusFilter(value)}
              >
                {value === "ALL"
                  ? "All"
                  : value.charAt(0) + value.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          {collectionOptions.length > 0 && (
            <select
              className="form-select form-select-sm product-collection-filter"
              value={collectionFilter}
              onChange={(e) => setCollectionFilter(e.target.value)}
              aria-label="Filter by collection"
            >
              <option value="">All collections</option>
              {collectionOptions.map((collection) => (
                <option key={collection._id} value={collection._id}>
                  {collection.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="table-responsive">
          <Table hover className="product-table align-middle mb-0">
            <thead>
              <tr>
                <th>Product</th>
                <th>Brand</th>
                <th>Category</th>
                <th>Status</th>
                <th>Delivery Type</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>{renderBody()}</tbody>
          </Table>
        </div>

        {filteredProducts.length > 0 && (
          <div className="product-table-footer">
            Showing {filteredProducts.length} of {productList.length} products
          </div>
        )}
      </div>

      {editProduct && (
        <EditProductModal
          key={editProduct._id}
          product={editProduct}
          onClose={() => setEditProduct(null)}
        />
      )}

      <DeleteProductModal
        product={deleteProduct}
        show={Boolean(deleteProduct)}
        onClose={() => setDeleteProduct(null)}
      />
    </div>
  );
};

export default AllProductsData;
