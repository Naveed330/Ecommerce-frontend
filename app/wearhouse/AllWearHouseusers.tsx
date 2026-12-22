
"use client";

import React, { useState } from "react";
import { Modal, Table } from "react-bootstrap";
import { FaTrash } from "react-icons/fa";
import { useSelector } from "react-redux";
import axios from "axios";

import CommonButton from "@/components/commonButton/CommonButton";
import type { RootState } from "../redux/store";
import "../roles/deleteModalStyle.css";

// =========================
// Types
// =========================

interface User {
    _id: string;
    firstName?: string;
    lastName?: string;
}

interface AllWearHouseusersProps {
    warehouseId: string;
    users: User[];
    setUsers: React.Dispatch<React.SetStateAction<User[]>>;
}

// =========================
// Component
// =========================

const AllWearHouseusers = ({
    warehouseId,
    users,
    setUsers,
}: AllWearHouseusersProps) => {
    
    const [deleteUserModal, setDeleteUserModal] = useState(false);
    const [deleteUserId, setDeleteUserId] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const token = useSelector((state: RootState) => state.auth?.user?.token);

    // =========================
    // Open Delete Modal
    // =========================

    const handleOpenDeleteModal = (userId: string) => {
        setDeleteUserId(userId);
        setDeleteUserModal(true);
    };

    // =========================
    // Close Delete Modal
    // =========================

    const handleCloseDeleteModal = () => {
        if (loading) return;

        setDeleteUserModal(false);
        setDeleteUserId(null);
    };

    // =========================
    // Delete User From Warehouse
    // =========================

    const handleDeleteUser = async () => {
        if (!deleteUserId || !token) {
            return;
        }

        try {
            setLoading(true);

            await axios.delete(
                `${process.env.NEXT_PUBLIC_API_URL}/warehouses/${warehouseId}/users`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                    },

                    // User IDs are sent in request body
                    data: {
                        userIds: [deleteUserId],
                    },
                }
            );

            // Close modal
            setDeleteUserModal(false);
            setDeleteUserId(null);

            // Remove user from local table
            setUsers((prevUsers) =>
                prevUsers.filter(
                    (user) => user._id !== deleteUserId
                )
            );

        } catch (error) {
            console.error(
                "Failed to remove user from warehouse:",
                error
            );
        } finally {
            setLoading(false);
        }
    };

    // =========================
    // Render
    // =========================

    return (
        <div className="table-responsive">
            <Table
                hover
                className="app-table align-middle mb-0"
            >
                <thead>
                    <tr>
                        <th>Name</th>
                        <th className="text-end">Action</th>
                    </tr>
                </thead>

                <tbody>
                    {users?.length > 0 ? (
                        users.map((user) => (
                            <tr key={user._id}>

                                <td>
                                    <div className="app-cell-with-avatar">
                                        <span className="app-avatar" aria-hidden="true">
                                            {`${user.firstName?.charAt(0) || ""}${user.lastName?.charAt(0) || ""}`.toUpperCase() || "U"}
                                        </span>
                                        <span className="app-cell-title">
                                            {user.firstName || user.lastName
                                                ? `${user.firstName || ""} ${user.lastName || ""
                                                    }`.trim()
                                                : "-"}
                                        </span>
                                    </div>
                                </td>

                                <td>
                                    <div className="role-actions">
                                        <CommonButton
                                            type="button"
                                            className="action-btn delete-btn"
                                            title="Remove User"
                                            aria-label="Remove user from warehouse"
                                            onClick={() =>
                                                handleOpenDeleteModal(
                                                    user._id
                                                )
                                            }
                                        >
                                            <FaTrash size={14} />
                                        </CommonButton>
                                    </div>
                                </td>
                            </tr>
                        ))
                    ) : (
                        <tr>
                            <td
                                colSpan={2}
                                className="app-table-empty"
                            >
                                No users assigned yet
                            </td>
                        </tr>
                    )}
                </tbody>
            </Table>

            {/* =========================
                Delete Confirmation Modal
            ========================= */}

            <Modal
                show={deleteUserModal}
                onHide={handleCloseDeleteModal}
                centered
                backdrop="static"
                keyboard={!loading}
                className="delete-role-modal"
            >
                <Modal.Header closeButton={!loading}>
                    <Modal.Title>
                        Remove User
                    </Modal.Title>
                </Modal.Header>

                <Modal.Body>
                    <div className="delete-role-content">
                        <div className="delete-role-icon">
                            !
                        </div>

                        <div>
                            <h5>Are you sure?</h5>

                            <p className="mb-1">
                                Are you sure you want to remove this
                                user from the warehouse?
                            </p>

                            <small className="text-muted">
                                The user will be removed from this
                                warehouse.
                            </small>
                        </div>
                    </div>
                </Modal.Body>

                <Modal.Footer>
                    <CommonButton
                        type="button"
                        className="delete-role-cancel-btn"
                        onClick={handleCloseDeleteModal}
                        disabled={loading}
                    >
                        Cancel
                    </CommonButton>

                    <CommonButton
                        type="button"
                        className="delete-role-confirm-btn"
                        onClick={handleDeleteUser}
                        disabled={loading}
                    >
                        {loading
                            ? "Removing..."
                            : "Remove User"}
                    </CommonButton>
                </Modal.Footer>
            </Modal>
        </div>
    );
};

export default AllWearHouseusers;

