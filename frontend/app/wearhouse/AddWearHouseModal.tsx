
"use client";

import React, { useMemo, useState } from "react";
import { Modal, Form } from "react-bootstrap";
import Select, { MultiValue } from "react-select";
import axios from "axios";
import { useSelector } from "react-redux";
import type { RootState } from "../redux/store";
import type { User } from "../redux/slices/userSlice";
import CommonButton from "@/components/commonButton/CommonButton";

// ====================
// Types
// ====================

interface AddWearHouseModalProps {
    openAddUserModal: boolean;
    setOpenAddUserModal: React.Dispatch<React.SetStateAction<boolean>>;
    warehouseId: string;
    onUsersAssigned?: () => void;
}

interface UserOption {
    value: string;
    label: string;
}

// ====================
// Component
// ====================

const AddWearHouseModal = ({
    openAddUserModal,
    setOpenAddUserModal,
    warehouseId,
    onUsersAssigned,
}: AddWearHouseModalProps) => {
    const [selectedUsers, setSelectedUsers] = useState<UserOption[]>([]);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const token = useSelector((state: RootState) => state.auth?.user?.token);
    const users: User[] = useSelector((state: RootState) => state.users.users);

    const userOptions = useMemo<UserOption[]>(() => {
        if (!Array.isArray(users)) return [];

        return users.map((user) => ({
            value: user._id,
            label: `${user.firstName || ""} ${user.lastName || ""}`.trim(),
        }));
    }, [users]);

    const handleUsersChange = (options: MultiValue<UserOption>) => {
        setSelectedUsers([...options]);
    };


    const handleClose = () => {
        if (isSubmitting) return;

        setSelectedUsers([]);
        setOpenAddUserModal(false);
    };

    const handleSubmit = async (
        event: React.FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault();

        if (!warehouseId) {
            console.error("Warehouse ID is missing");
            return;
        }

        if (!selectedUsers.length) {
            return;
        }

        const payload = {
            userIds: selectedUsers.map((user) => user.value),
        };

        try {
            setIsSubmitting(true);

            await axios.post(
                `${process.env.NEXT_PUBLIC_API_URL}/warehouses/${warehouseId}/users`,
                payload,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                    },
                }
            );

            handleClose();
            onUsersAssigned?.();
        } catch (error) {
            if (axios.isAxiosError(error)) {
                console.error(
                    "Assign users error:",
                    error.response?.data || error.message
                );
            } else {
                console.error("Assign users error:", error);
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Modal
            show={openAddUserModal}
            onHide={handleClose}
            centered
            backdrop="static"
        >
            <Form onSubmit={handleSubmit}>
                <Modal.Header closeButton>
                    <Modal.Title>
                        Assign Users to Warehouse
                    </Modal.Title>
                </Modal.Header>

                <Modal.Body>
                    <Form.Group>
                        <Form.Label>
                            Select Users
                            <span className="text-danger ms-1">*</span>
                        </Form.Label>

                        <Select<UserOption, true>
                            isMulti
                            isSearchable
                            options={userOptions}
                            value={selectedUsers}
                            onChange={handleUsersChange}
                            placeholder="Select users..."
                            closeMenuOnSelect={false}
                            noOptionsMessage={() => "No users found"}
                            classNamePrefix="warehouse-user-select"
                        />

                        {selectedUsers.length > 0 && (
                            <div className="mt-2 text-muted small">
                                {selectedUsers.length} user
                                {selectedUsers.length !== 1
                                    ? "s"
                                    : ""}{" "}
                                selected
                            </div>
                        )}
                    </Form.Group>
                </Modal.Body>

                <Modal.Footer>
                    <div className="role-modal-actions">
                        <CommonButton
                            type="button"
                            className="role-btn role-btn-close"
                            onClick={handleClose}
                            disabled={isSubmitting}
                        >
                            Cancel
                        </CommonButton>

                        <CommonButton
                            type="submit"
                            className="role-btn role-btn-create"
                            disabled={
                                isSubmitting ||
                                selectedUsers.length === 0
                            }
                        >
                            {isSubmitting ? "Assigning..." : "Assign Users"}
                        </CommonButton>

                    </div>
                </Modal.Footer>
            </Form>
        </Modal>
    );
};

export default AddWearHouseModal;

