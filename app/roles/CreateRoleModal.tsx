
"use client";

import axios from "axios";
import React, { useState } from "react";
import { Modal, Tabs, Tab, Form } from "react-bootstrap";
import { useDispatch, useSelector } from "react-redux";
import CommonButton from "@/components/commonButton/CommonButton";
import type { AppDispatch, RootState } from "../redux/store";
import type { Permission } from "../redux/slices/permissionSlice";
import { getRoles } from "../redux/slices/roleSlice";

interface CreateRoleModalProps {
    openRoleModal: boolean;
    setOpenRoleModal: React.Dispatch<React.SetStateAction<boolean>>;
}

const CreateRoleModal: React.FC<CreateRoleModalProps> = ({
    openRoleModal,
    setOpenRoleModal,
}) => {
    const [roleName, setRoleName] = useState("");
    const [selectedPermissions, setSelectedPermissions] = useState<string[]>(
        []
    );
    const token = useSelector(
        (state: RootState) => state.auth.user?.token
    );
    const dispatch = useDispatch<AppDispatch>();
    const [activeTab, setActiveTab] = useState("details");

    const { permissions } = useSelector(
        (state: RootState) => state.permissions
    );

    const handleClose = () => {
        setOpenRoleModal(false);

        setRoleName("");
        setSelectedPermissions([]);
        setActiveTab("details");
    };


    const handlePermissionChange = (permissionId: string) => {
        setSelectedPermissions((previous) => {
            if (previous.includes(permissionId)) {
                return previous.filter((id) => id !== permissionId);
            }

            return [...previous, permissionId];
        });
    };


    const handleSubmoduleSelectAll = (
        submodulePermissions: Permission[]
    ) => {
        const permissionIds = submodulePermissions.map(
            (permission) => permission._id
        );

        const allSelected = permissionIds.every((id) =>
            selectedPermissions.includes(id)
        );

        if (allSelected) {
            setSelectedPermissions((previous) =>
                previous.filter((id) => !permissionIds.includes(id))
            );
        } else {
            setSelectedPermissions((previous) =>
                Array.from(
                    new Set([...previous, ...permissionIds])
                )
            );
        }
    };
    const groupedPermissions = permissions.reduce(
        (
            modules: Record<
                string,
                Record<string, Permission[]>
            >,
            permission
        ) => {
            if (!modules[permission.module]) {
                modules[permission.module] = {};
            }

            if (!modules[permission.module][permission.submodule]) {
                modules[permission.module][permission.submodule] = [];
            }

            modules[permission.module][permission.submodule].push(
                permission
            );

            return modules;
        },
        {}
    );



    const handleSubmit = async (
        e: React.FormEvent<HTMLFormElement>
    ) => {
        e.preventDefault();

        if (!roleName.trim()) {
            return;
        }

        const payload = {
            name: roleName.trim(),
            permissions: selectedPermissions,
        };

        try {
            await axios.post(
                `${process.env.NEXT_PUBLIC_API_URL}/roles`,
                payload,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                    },
                }
            );

            // Close modal
            handleClose();
            dispatch(getRoles());

        } catch (error: unknown) {
            console.error(
                "Create role error:",
                axios.isAxiosError(error)
                    ? error.response?.data || error.message
                    : error
            );
        }
    };


    return (
        <Modal
            show={openRoleModal}
            onHide={handleClose}
            centered
            backdrop="static"
            keyboard={false}
            size="lg"
        >
            <Form onSubmit={handleSubmit}>
                <Modal.Header closeButton style={{ border: 'none' }} >
                    <Modal.Title>Create Role</Modal.Title>
                </Modal.Header>

                <Modal.Body className="modal_body_control" >
                    <Tabs
                        activeKey={activeTab}
                        onSelect={(key) =>
                            setActiveTab(key || "details")
                        }
                        className="mb-4"
                    >
                        <Tab
                            eventKey="details"
                            title="Role"
                        >
                            <div>
                                <Form.Label className="mb-0" >
                                    Role Name
                                </Form.Label>

                                <Form.Control
                                    type="text"
                                    placeholder="Enter role name"
                                    value={roleName}
                                    onChange={(e) =>
                                        setRoleName(e.target.value)
                                    }
                                    required
                                />
                            </div>
                        </Tab>

                        {/* =========================
                            PERMISSIONS
                        ========================== */}
                        {/* (${selectedPermissions.length}) */}
                        <Tab
                            eventKey="permissions"
                            title={`Select Permissions`}
                        >
                            <div className="permissions-wrapper">
                                {Object.keys(groupedPermissions).length ===
                                    0 ? (
                                    <div className="text-center py-4 text-muted">
                                        No Permissions Available.
                                    </div>
                                ) : (
                                    Object.entries(
                                        groupedPermissions
                                    )?.map(
                                        (
                                            [
                                                moduleName,
                                                submodules,
                                            ]
                                        ) => (
                                            <div
                                                key={moduleName}
                                                className="mb-4"
                                            >
                                                {/* MODULE */}
                                                <div className="permission-module-title">
                                                    {moduleName
                                                        .replace(
                                                            /_/g,
                                                            " "
                                                        )
                                                        .replace(
                                                            /\b\w/g,
                                                            (char) =>
                                                                char.toUpperCase()
                                                        )}
                                                </div>

                                                {Object.entries(
                                                    submodules
                                                ).map(
                                                    (
                                                        [
                                                            submoduleName,
                                                            submodulePermissions,
                                                        ]
                                                    ) => {
                                                        const allSelected =
                                                            submodulePermissions.every(
                                                                (
                                                                    permission
                                                                ) =>
                                                                    selectedPermissions.includes(
                                                                        permission._id
                                                                    )
                                                            );

                                                        return (
                                                            <div
                                                                key={
                                                                    submoduleName
                                                                }
                                                                className="permission-submodule"
                                                            >
                                                                {/* SUBMODULE HEADER */}
                                                                <div className="d-flex justify-content-between align-items-center mb-2">
                                                                    <h6 className="mb-0 text-capitalize">
                                                                        {submoduleName.replace(
                                                                            /_/g,
                                                                            " "
                                                                        )}
                                                                    </h6>

                                                                    <CommonButton
                                                                        type="button"
                                                                        className="p-0 permission-select-btn"
                                                                        onClick={() =>
                                                                            handleSubmoduleSelectAll(submodulePermissions)
                                                                        }
                                                                    >
                                                                        {allSelected ? "Unselect All" : "Select All"}
                                                                    </CommonButton>
                                                                </div>

                                                                {/* ACTIONS */}
                                                                <div className="row">
                                                                    {submodulePermissions.map(
                                                                        (
                                                                            permission
                                                                        ) => (
                                                                            <div
                                                                                key={
                                                                                    permission._id
                                                                                }
                                                                                className="col-md-4 col-lg-3 mb-2"
                                                                            >
                                                                                <Form.Check
                                                                                    type="checkbox"
                                                                                    id={
                                                                                        permission._id
                                                                                    }
                                                                                    label={
                                                                                        permission.action
                                                                                            .charAt(
                                                                                                0
                                                                                            )
                                                                                            .toUpperCase() +
                                                                                        permission.action.slice(
                                                                                            1
                                                                                        )
                                                                                    }
                                                                                    checked={selectedPermissions.includes(
                                                                                        permission._id
                                                                                    )}
                                                                                    onChange={() =>
                                                                                        handlePermissionChange(
                                                                                            permission._id
                                                                                        )
                                                                                    }
                                                                                />
                                                                            </div>
                                                                        )
                                                                    )}
                                                                </div>
                                                            </div>
                                                        );
                                                    }
                                                )}
                                            </div>
                                        )
                                    )
                                )}
                            </div>
                        </Tab>
                    </Tabs>
                </Modal.Body>

                <Modal.Footer style={{ border: 'none' }}>
                    <div className="role-modal-actions">
                        <CommonButton
                            type="button"
                            className="role-btn role-btn-close"
                            onClick={handleClose}
                        >
                            Close
                        </CommonButton>

                        <CommonButton
                            type="submit"
                            className="role-btn role-btn-create"
                            disabled={!roleName.trim()}
                        >
                            Create Role
                        </CommonButton>
                    </div>
                </Modal.Footer>
            </Form>
        </Modal>
    );
};

export default CreateRoleModal;

