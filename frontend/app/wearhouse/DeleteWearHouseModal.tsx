"use client"
import React, { useState } from 'react'
import CommonButton from "@/components/commonButton/CommonButton"
import { Modal } from 'react-bootstrap'
import { useDispatch, useSelector } from 'react-redux'
import axios from 'axios'
import { deleteWarehouse } from '../redux/slices/wearhouseSlice'
import type { AppDispatch, RootState } from '../redux/store'
import '../roles/deleteModalStyle.css'

interface DeleteWearHouseModalProps {
    deleteWearHouseID: string | null;
    deleteWearHouseModal: boolean;
    setDeleteWearHouseModal: React.Dispatch<React.SetStateAction<boolean>>;
    setDeleteWearHouseID: React.Dispatch<React.SetStateAction<string | null>>;
}

const DeleteWearHouseModal = ({ deleteWearHouseID, deleteWearHouseModal, setDeleteWearHouseModal, setDeleteWearHouseID }: DeleteWearHouseModalProps) => {
    
    const [loading, setLoading] = useState(false);
    const dispatch = useDispatch<AppDispatch>()
    const token = useSelector( (state: RootState) => state.auth?.user?.token);

    const handleClose = () => {
        if (loading) return;

            setDeleteWearHouseModal(false)
            setDeleteWearHouseID(null)
    };

    const handleDeleteRole = async () => {
        if (!deleteWearHouseID) return;

        try {
            setLoading(true);

            await axios.delete(
                `${process.env.NEXT_PUBLIC_API_URL}/warehouses/${deleteWearHouseID}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            dispatch(deleteWarehouse(deleteWearHouseID))
            handleClose()
        } catch (error) {
            console.error("Failed to delete role:", error);
        } finally {
            setLoading(false);
        }
    };
    return (
        <div>
            <Modal
                show={deleteWearHouseModal}
                onHide={handleClose}
                centered
                backdrop="static"
                keyboard={!loading}
                className="delete-role-modal"
            >
                <Modal.Header closeButton={!loading}>
                    <Modal.Title>Delete WearHouse</Modal.Title>
                </Modal.Header>

                <Modal.Body>
                    <div className="delete-role-content">
                        <div className="delete-role-icon">
                            !
                        </div>

                        <div>
                            <h5>Are you sure?</h5>

                            <p>
                                Are you sure you want to Delete this WearHouse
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
                        {loading ? "Deleting..." : "Delete WearHouse"}
                    </CommonButton>
                </Modal.Footer>
            </Modal>
        </div>
    )
}

export default DeleteWearHouseModal