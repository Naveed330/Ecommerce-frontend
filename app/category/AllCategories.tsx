"use client";

import React, { useEffect } from "react";
import { Alert, Table, Spinner } from "react-bootstrap";
import { useDispatch, useSelector } from "react-redux";
import { getCategories } from "../redux/slices/categorySlice";
import type { AppDispatch, RootState } from "../redux/store";
import Image from "next/image";
import "../roles/userRolesStyle.css";
import CommonButton from "@/components/commonButton/CommonButton";
import { FiTrash2, FiEdit2 } from "react-icons/fi";
import DeleteCategoryModal from "./DeleteCategoryModal";
import EditCategoryModal from "./EditCategoryModal";
const AllCategories = () => {
  const dispatch = useDispatch<AppDispatch>();

  const [openDeleteModal, setOpenDeleteModal] = React.useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = React.useState<
    string | null
  >(null);

  const [openEditModal, setOpenEditModal] = React.useState(false);
  const [selectedCategoryIdForEdit, setSelectedCategoryIdForEdit] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState("");

  const { category, isLoading, error } = useSelector(
    (state: RootState) => state.category,
  );

  useEffect(() => {
    dispatch(getCategories());
  }, [dispatch]);

  const categories = category?.categories || [];

  return (
    <div className="app-table-card">
      {successMessage && (
        <Alert variant="success" dismissible onClose={() => setSuccessMessage("")} role="status" className="m-3">
          {successMessage}
        </Alert>
      )}
      {error && (
        <Alert variant="danger" className="m-3">
          {error}
          <CommonButton type="button" className="ms-3" onClick={() => dispatch(getCategories())} disabled={isLoading}>
            Retry
          </CommonButton>
        </Alert>
      )}
      <div className="app-table-toolbar">
        <span>
          Total: <strong>{category?.count ?? categories.length}</strong>
        </span>
      </div>
      <div className="table-responsive">
        <Table hover className="app-table align-middle mb-0">
          <thead>
            <tr>
              <th>Category</th>
              <th>Status</th>
              <th className="text-end">Actions</th>
            </tr>
          </thead>

          <tbody>
            {isLoading && categories.length === 0 ? (
              <tr>
                <td colSpan={3} className="app-table-empty">
                  <Spinner animation="border" size="sm" className="me-2" />
                  Loading categories...
                </td>
              </tr>
            ) : categories.length === 0 ? (
              <tr>
                <td colSpan={3} className="app-table-empty">
                  No categories found.
                </td>
              </tr>
            ) : (
              Array.isArray(categories) &&
              categories.map((item) => (
                <tr key={item._id}>
                  <td>
                    <div className="app-cell-with-avatar">
                      {item?.imageUrl ? (
                        <Image
                          src={item.imageUrl}
                          alt={item.name}
                          width={32}
                          height={32}
                          className="app-avatar"
                          style={{ cursor: "pointer" }}
                        />
                      ) : (
                        <span className="app-avatar" aria-hidden="true">
                          {item?.name?.charAt(0)?.toUpperCase()}
                        </span>
                      )}
                      <span>
                        <span className="app-cell-title">{item?.name}</span>
                      </span>
                    </div>
                  </td>

                  <td>
                    {item.status ? (
                      <span
                        className={`app-status ${item.status.toUpperCase() === "ACTIVE" ? "is-active" : "is-inactive"}`}
                      >
                        {item.status.toLowerCase()}
                      </span>
                    ) : (
                      <span className="app-muted">-</span>
                    )}
                  </td>

                  <td>
                    <div className="role-actions">
                      <CommonButton
                        type="button"
                        className="action-btn edit-btn"
                        title="Edit Category"
                        aria-label={`Edit ${item.name}`}
                        onClick={() => {
                          setSuccessMessage("");
                          setSelectedCategoryIdForEdit(item._id);
                          setOpenEditModal(true);
                        }}
                      >
                        <FiEdit2 size={16} />
                      </CommonButton>

                      <CommonButton
                        type="button"
                        className="action-btn delete-btn"
                        title="Delete Category"
                        aria-label={`Delete ${item.name}`}
                        onClick={() => {
                          setSelectedCategoryId(item._id);
                          setOpenDeleteModal(true);
                        }}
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

      <DeleteCategoryModal
        openDeleteModal={openDeleteModal}
        setOpenDeleteModal={setOpenDeleteModal}
        selectedCategoryId={selectedCategoryId}
      />

      <EditCategoryModal
        openEditModal={openEditModal}
        setOpenEditModal={setOpenEditModal}
        selectedCategoryIdForEdit={selectedCategoryIdForEdit}
        setSelectedCategoryIdForEdit={setSelectedCategoryIdForEdit}
        onUpdated={(name) => setSuccessMessage(`"${name}" was updated successfully.`)}
      />
    </div>
  );
};

export default AllCategories;
