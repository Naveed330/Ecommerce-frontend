"use client";

import React, { useState } from "react";
import { Modal } from "react-bootstrap";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import './deleteModalStyle.css'
import CommonButton from "@/components/commonButton/CommonButton";
import { getRoles } from "../redux/slices/roleSlice";
import type { AppDispatch, RootState } from "../redux/store";

export interface DeleteRoleDetails {
    _id?: string;
    name?: string;
}

interface DeleteRoleModalProps {
    deleteRoleDetails: DeleteRoleDetails | null;
    openDeleteRoleModal: boolean;
    setOpenDeleteRoleModal: React.Dispatch<React.SetStateAction<boolean>>;
    setDeleteRoleDetails: React.Dispatch<
        React.SetStateAction<DeleteRoleDetails | null>
    >;
}

const DeleteRoleModal = ({
    deleteRoleDetails,
    openDeleteRoleModal,
    setOpenDeleteRoleModal,
    setDeleteRoleDetails,
}: DeleteRoleModalProps) => {
    const [loading, setLoading] = useState(false);
    const dispatch = useDispatch<AppDispatch>();

    const token = useSelector(
        (state: RootState) => state.auth?.user?.token
    );

    const handleClose = () => {
        if (loading) return;

        setOpenDeleteRoleModal(false);
        setDeleteRoleDetails(null);
    };

    const handleDeleteRole = async () => {
        if (!deleteRoleDetails?._id) return;

        try {
            setLoading(true);

            await axios.delete(
                `${process.env.NEXT_PUBLIC_API_URL}/role/${deleteRoleDetails._id}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            setLoading(false);
            handleClose();
            dispatch(getRoles());

        } catch (error) {
            console.error("Failed to delete role:", error);
            setLoading(false);
        }
    };

    return (
        <Modal
            show={openDeleteRoleModal}
            onHide={handleClose}
            centered
            backdrop="static"
            keyboard={!loading}
            className="delete-role-modal"
        >
            <Modal.Header closeButton={!loading}>
                <Modal.Title>Delete Role</Modal.Title>
            </Modal.Header>

            <Modal.Body>
                <div className="delete-role-content">
                    <div className="delete-role-icon">
                        !
                    </div>

                    <div>
                        <h5>Are you sure?</h5>

                        <p>
                            Are you sure you want to Delete this Role
                            {deleteRoleDetails?.name
                                ? ` "${deleteRoleDetails.name}"`
                                : ""}
                            ?
                        </p>

                        <small>
                            This action cannot be undone.
                        </small>
                    </div>
                </div>
            </Modal.Body>

            <Modal.Footer>
                <CommonButton
                    type="button"
                    className="delete-role-cancel-btn"
                    onClick={handleClose}
                    disabled={loading}
                >
                    Close
                </CommonButton>

                <CommonButton
                    type="button"
                    className="delete-role-confirm-btn"
                    onClick={handleDeleteRole}
                    disabled={loading}
                >
                    {loading ? "Deleting..." : "Delete Role"}
                </CommonButton>
            </Modal.Footer>
        </Modal>
    );
};

export default DeleteRoleModal;