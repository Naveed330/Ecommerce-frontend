"use client";

import React, { useState } from "react";
import { useSelector } from "react-redux";
import { Table } from "react-bootstrap";
import type { RootState } from "../redux/store";
import type { User } from "../redux/slices/userSlice";
import AdminEditUser from "./AdminEditUser";
import { FiEdit2 } from "react-icons/fi";

const getInitials = (user: User) =>
    `${user.firstName?.charAt(0) || ""}${user.lastName?.charAt(0) || ""}`.toUpperCase() || "U";

const AllUsers = () => {
    const [editingUser, setEditingUser] = useState<User | null>(null);
    const canUpdate = useSelector((state: RootState) =>
        state.auth.user?.permissions?.some((permission) => permission.name === "app_management:users:update") ?? false
    );
    const users: User[] = useSelector(
        (state: RootState) => state.users.users
    );
    const userList = Array.isArray(users) ? users : [];

    return (
        <div className="app-table-card">
            <div className="app-table-toolbar">
                <span>
                    Total: <strong>{userList.length}</strong>
                </span>
            </div>
            <div className="table-responsive">
                <Table hover className="app-table align-middle mb-0">
                    <thead>
                        <tr>
                            <th>User</th>
                            <th>Email</th>
                            <th>Phone</th>
                            <th>Role</th>
                            <th>Status</th>
                            {canUpdate && <th>Actions</th>}
                        </tr>
                    </thead>

                    <tbody>
                        {userList.length > 0 ? (
                            userList.map((user) => (
                                <tr key={user._id}>

                                    {/* User */}
                                    <td>
                                        <div className="app-cell-with-avatar">
                                            <span className="app-avatar" aria-hidden="true">
                                                {getInitials(user)}
                                            </span>
                                            <span className="app-cell-title">
                                                {`${user.firstName || ""} ${user.lastName || ""}`.trim() || "-"}
                                            </span>
                                        </div>
                                    </td>

                                    {/* Email */}
                                    <td>{user.email || <span className="app-muted">-</span>}</td>

                                    {/* Phone */}
                                    <td>{user.phone || <span className="app-muted">-</span>}</td>

                                    {/* Role */}
                                    <td>
                                        {user.role?.name ? (
                                            <span className="app-chip is-gold">
                                                {user.role.name}
                                            </span>
                                        ) : (
                                            <span className="app-muted">-</span>
                                        )}
                                    </td>

                                    {/* Status */}
                                    <td>
                                        <span
                                            className={`app-status ${user.status === "ACTIVE" ? "is-active" : "is-inactive"}`}
                                        >
                                            {user.status?.toLowerCase() || "unknown"}
                                        </span>
                                    </td>
                                    {canUpdate && (
                                        <td>
                                            <button type="button" className="btn btn-sm btn-outline-secondary"
                                                aria-label={`Edit ${user.firstName || "user"}`}
                                                onClick={() => setEditingUser(user)}>
                                                <FiEdit2 aria-hidden="true" /> Edit
                                            </button>
                                        </td>
                                    )}

                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={canUpdate ? 6 : 5} className="app-table-empty">
                                    No users found
                                </td>
                            </tr>
                        )}
                    </tbody>
                </Table>
            </div>
            {editingUser && <AdminEditUser key={editingUser._id} user={editingUser} onClose={() => setEditingUser(null)} />}
        </div>
    );
};

export default AllUsers;
