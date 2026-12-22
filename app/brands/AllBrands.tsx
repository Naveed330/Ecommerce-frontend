"use client";

import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Table } from "react-bootstrap";
import { FiTrash2, FiEdit2 } from "react-icons/fi";
import { getbrands, type Brands } from "../redux/slices/brandsSlice";
import type { AppDispatch, RootState } from "../redux/store";
import CommonButton from "@/components/commonButton/CommonButton";
import DeleteBrandsModal from "./DeleteBrandsModal";
import EditBrandModal from "./EditBrandModal";

const AllBrands = () => {
  const dispatch = useDispatch<AppDispatch>();

  const [openDeleteModal, setOpenDeleteModal] = useState(false);
  const [brandToDelete, setBrandToDelete] = useState<string | null>(null);

  const [openEditModal, setOpenEditModal] = useState(false);
  const [brandToEdit, setBrandToEdit] = useState<Brands | null>(null);
  const { brands } = useSelector((state: RootState) => state.brands);

  useEffect(() => {
    dispatch(getbrands());
  }, [dispatch]);

  return (
    <div className="app-table-card">
      <div className="app-table-toolbar">
        <span>
          Total: <strong>{Array.isArray(brands) ? brands.length : 0}</strong>
        </span>
      </div>
      <div className="table-responsive">
        <Table hover className="app-table align-middle mb-0">
          <thead>
            <tr>
              <th>Brand</th>
              <th>Website</th>
              <th className="text-end">Actions</th>
            </tr>
          </thead>

          <tbody>
            {brands && brands?.length > 0 ? (
              brands?.map((brand: Brands) => (
                <tr key={brand._id}>
                  <td>
                    <div className="app-cell-with-avatar">
                      <span className="app-avatar" aria-hidden="true">
                        {brand?.name?.charAt(0)?.toUpperCase()}
                      </span>
                      <span className="app-cell-title">{brand?.name}</span>
                    </div>
                  </td>

                  <td>
                    {brand.website ? (
                      <a
                        href={brand.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="app-link"
                      >
                        {brand.website}
                      </a>
                    ) : (
                      <span className="app-muted">-</span>
                    )}
                  </td>

                  <td>
                    <div className="role-actions">
                      <CommonButton
                        type="button"
                        className="action-btn edit-btn"
                        title="Edit Brand"
                        aria-label={`Edit ${brand.name}`}
                        onClick={() => {
                          setBrandToEdit(brand);
                          setOpenEditModal(true);
                        }}
                      >
                        <FiEdit2 size={16} />
                      </CommonButton>

                      <CommonButton
                        type="button"
                        className="action-btn delete-btn"
                        title="Delete Brand"
                        aria-label={`Delete ${brand.name}`}
                        onClick={() => {
                          setBrandToDelete(brand._id);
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
                <td colSpan={3} className="app-table-empty">
                  No brands found
                </td>
              </tr>
            )}
          </tbody>
        </Table>
      </div>

      <DeleteBrandsModal
        setBrandToDelete={setBrandToDelete}
        open={openDeleteModal}
        onClose={() => setOpenDeleteModal(false)}
        brandToDelete={brandToDelete}
      />

      <EditBrandModal
        setOpenEditModal={setOpenEditModal}
        open={openEditModal}
        onClose={() => setOpenEditModal(false)}
        brandToEdit={brandToEdit}
      />
    </div>
  );
};

export default AllBrands;
