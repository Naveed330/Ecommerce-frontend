
"use client";

import React, { useState } from "react";
import { Table, Badge } from "react-bootstrap";
import { FiEdit2, FiTrash2 } from "react-icons/fi";
import { useSelector } from "react-redux";

import "./userRolesStyle.css";
import CommonButton from "@/components/commonButton/CommonButton";
import DeleteRoleModal, { type DeleteRoleDetails } from "./DeleteRoleModal";
import Link from "next/link";
interface Permission {
    _id: string;
    name: string;
    action: string;
    module: string;
    submodule: string;
}

interface Role {
    _id: string;
    name: string;
    permissions: Permission[];
}

interface RootState {
    roles: {
        roles: Role[];
    };
}

const formatLabel = (value: string) => {
    return value
        .replace(/_/g, " ")
        .replace(/-/g, " ")
        .replace(/\b\w/g, (char) => char.toUpperCase());
};

const getActionVariant = (action: string) => {
    switch (action.toLowerCase()) {
        case "create":
            return "success";

        case "update":
            return "primary";

        case "delete":
            return "danger";

        case "read":
            return "secondary";

        default:
            return "dark";
    }
};

const AllRoles = () => {
    const { roles } = useSelector((state: RootState) => state.roles);

    // Edit Role Permisson State
    const [openDeleteRoleModal, setOpenDeleteRoleModal] = useState(false)
    const [deleteRoleDetails, setDeleteRoleDetails] = useState<DeleteRoleDetails | null>(null)

    return (
        <div className="app-table-card">
            <div className="app-table-toolbar">
                <span>
                    Total: <strong>{roles?.length || 0}</strong>
                </span>
            </div>
            <div className="table-responsive">
                <Table
                    hover
                    className="app-table align-middle mb-0"
                >
                    <thead>
                        <tr>
                            <th>Role</th>
                            <th>Permissions</th>
                            <th className="actions-column">
                                Actions
                            </th>
                        </tr>
                    </thead>

                    <tbody>
                        {roles?.length > 0 ? (
                            roles.map((role) => (
                                <tr key={role._id}>

                                    {/* Role */}
                                    <td>
                                        <div className="app-cell-with-avatar">
                                            <div className="app-avatar" aria-hidden="true">
                                                {role?.name
                                                    ?.charAt(0)
                                                    ?.toUpperCase()}
                                            </div>

                                            <span className="app-cell-title">
                                                {formatLabel(role?.name)}
                                            </span>
                                        </div>
                                    </td>

                                    {/* Permissions */}
                                    <td>
                                        {role?.permissions?.length > 0 ? (
                                            <div className="app-chip-list">
                                                {role?.permissions?.map(
                                                    (permission) => (
                                                        <Badge
                                                            key={
                                                                permission._id
                                                            }
                                                            bg={getActionVariant(
                                                                permission.action
                                                            )}
                                                            className="permission-badge"
                                                        >
                                                            {formatLabel(
                                                                permission.module
                                                            )}{" "}
                                                            -{" "}
                                                            {formatLabel(
                                                                permission.action
                                                            )}
                                                        </Badge>
                                                    )
                                                )}
                                            </div>
                                        ) : (
                                            <span className="app-muted">
                                                No permissions assigned
                                            </span>
                                        )}
                                    </td>

                                    {/* Actions */}
                                    <td>
                                        <div className="role-actions">
                                            <Link
                                                href={{
                                                    pathname: `/roles/EditRoleDetails/${role._id}`,
                                                    query: {
                                                        role: encodeURIComponent(JSON.stringify(role)),
                                                    },
                                                }}
                                                className="action-btn edit-btn"
                                                title="Edit Role"
                                                aria-label={`Edit ${role.name}`}
                                            >
                                                <FiEdit2 size={16} />
                                            </Link>

                                            <CommonButton
                                                type="button"
                                                className="action-btn delete-btn"
                                                title="Delete Role"
                                                aria-label={`Delete ${role.name}`}
                                                onClick={() => {
                                                    setDeleteRoleDetails({ _id: role._id, name: role.name })
                                                    setOpenDeleteRoleModal(true)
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
                                <td
                                    colSpan={3}
                                    className="app-table-empty"
                                >
                                    No roles found
                                </td>
                            </tr>
                        )}
                    </tbody>
                </Table>
            </div>

            {/* Delete Modal */}
            <DeleteRoleModal
                setDeleteRoleDetails={setDeleteRoleDetails}
                setOpenDeleteRoleModal={setOpenDeleteRoleModal}
                deleteRoleDetails={deleteRoleDetails}
                openDeleteRoleModal={openDeleteRoleModal}
            />

        </div>
    );
};

export default AllRoles;