"use client";

import React, { useEffect } from "react";
import { Alert, Table } from "react-bootstrap";
import { useDispatch, useSelector } from "react-redux";
import { getAttributes, type Attributes } from "../redux/slices/attributeSlice";
import type { AppDispatch, RootState } from "../redux/store";
import CommonButton from "@/components/commonButton/CommonButton";
import { FiTrash2, FiEdit2 } from "react-icons/fi";
import DeleteAttributesModal from "./DeleteAttributesModal";
import EditAttributesModal from "./EditAttributesModal";
const AllAttributes = () => {
  const dispatch = useDispatch<AppDispatch>();

  const { attribute } = useSelector((state: RootState) => state.attribute);
  const attributes = Array.isArray(attribute) ? attribute : [];

  const [openEditModal, setOpenEditModal] = React.useState(false);
  const [openDeleteModal, setOpenDeleteModal] = React.useState(false);

  const [attributeToEdit, setAttributeToEdit] = React.useState<Attributes | null>(null);
  const [attributeToDelete, setAttributeToDelete] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState("");

  useEffect(() => {
    dispatch(getAttributes());
  }, [dispatch]);

  return (
    <div className="app-table-card">
      {successMessage && (
        <Alert variant="success" dismissible onClose={() => setSuccessMessage("")} role="status" className="m-3">
          {successMessage}
        </Alert>
      )}
      <div className="app-table-toolbar">
        <span>
          Total: <strong>{attributes.length}</strong>
        </span>
      </div>
      <div className="table-responsive">
        <Table hover className="app-table align-middle mb-0">
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Unit</th>
              <th>Options</th>
              <th className="text-end">Actions</th>
            </tr>
          </thead>

          <tbody>
            {attributes.length > 0 ? (
              Array.isArray(attributes) &&
              attributes.map((item) => (
                <tr key={item._id}>
                  <td>
                    <div className="app-cell-title">{item.name}</div>

                    {item.description && (
                      <small className="app-cell-sub">{item.description}</small>
                    )}
                  </td>

                  <td>
                    {item.type ? (
                      <span className="app-chip is-gold">{item.type}</span>
                    ) : (
                      <span className="app-muted">-</span>
                    )}
                  </td>

                  <td>{item.unit || <span className="app-muted">-</span>}</td>

                  <td>
                    {item.options && item.options.length > 0 ? (
                      <div className="app-chip-list">
                        {item.options
                          .map((option) =>
                            typeof option === "string"
                              ? option
                              : option.label || option.name || option.value,
                          )
                          .filter(Boolean)
                          .map((label, optionIndex) => (
                            <span
                              className="app-chip"
                              key={`${label}-${optionIndex}`}
                            >
                              {label}
                            </span>
                          ))}
                      </div>
                    ) : (
                      <span className="app-muted">-</span>
                    )}
                  </td>

                  <td>
                    <div className="role-actions">
                      <CommonButton
                        type="button"
                        className="action-btn edit-btn"
                        title="Edit Attribute"
                        aria-label={`Edit ${item.name}`}
                        onClick={() => {
                          setSuccessMessage("");
                          setAttributeToEdit(item);
                          setOpenEditModal(true);
                        }}
                      >
                        <FiEdit2 size={16} />
                      </CommonButton>

                      <CommonButton
                        type="button"
                        className="action-btn delete-btn"
                        title="Delete Attribute"
                        onClick={() => {
                          setAttributeToDelete(item._id);
                          setOpenDeleteModal(true);
                        }}
                      >
                        <FiTrash2 size={16} />
                      </CommonButton>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="app-table-empty">
                  No Attributes Found.
                </td>
              </tr>
            )}
          </tbody>
        </Table>
      </div>

      <DeleteAttributesModal
        open={openDeleteModal}
        onClose={() => setOpenDeleteModal(false)}
        attributeId={attributeToDelete}
      />

      <EditAttributesModal
        open={openEditModal}
        onClose={() => {
          setOpenEditModal(false);
          setAttributeToEdit(null);
        }}
        attribute={attributeToEdit}
        onSuccess={() => setSuccessMessage("Attribute updated successfully.")}
      />
    </div>
  );
};

export default AllAttributes;
