"use client";

import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Spinner, Table, Image } from "react-bootstrap";

import { getwearhouse, type Wearhouse, type WearhouseAddress } from "../redux/slices/wearhouseSlice";
import type { AppDispatch, RootState } from "../redux/store";
import default_image from '../assets/default_image.jpg'
import CommonButton from "@/components/commonButton/CommonButton";
import { FiEye, FiTrash2 } from "react-icons/fi";
import DeleteWearHouseModal from "./DeleteWearHouseModal";
import Link from "next/link";

const AllWearHouse = () => {
    const dispatch = useDispatch<AppDispatch>();

    const [deleteWearHouseModal, setDeleteWearHouseModal] = useState(false)
    const [deleteWearHouseID, setDeleteWearHouseID] = useState<string | null>(null)

    const token = useSelector(
        (state: RootState) => state.auth?.user?.token
    );

    const { wearhouse, isLoading } = useSelector(
        (state: RootState) => state.wearhouse
    );

    useEffect(() => {
        if (token) {
            dispatch(getwearhouse());
        }
    }, [dispatch, token]);

    // Older persisted state may still hold the raw API object until the first fetch completes.
    const warehouses: Wearhouse[] = Array.isArray(wearhouse) ? wearhouse : [];

    const getAddress = (address?: WearhouseAddress) => {
        if (!address) return "-";

        const parts = [
            address.addressLine1,
            address.addressLine2,
            address.city,
            address.state,
            address.country,
            address.postalCode,
        ].filter(Boolean);

        return parts.length > 0 ? parts.join(", ") : "-";
    };

    return (
        <div className="app-table-card">

            <div className="app-table-toolbar">
                <span>
                    Total: <strong>{warehouses.length}</strong>
                </span>
            </div>

            <div className="table-responsive">
                <Table hover className="app-table align-middle mb-0">
                    <thead>
                        <tr>
                            <th>Warehouse</th>
                            <th>Code</th>
                            <th>Phone</th>
                            <th>Address</th>
                            <th>Status</th>
                            <th className="text-end">Actions</th>
                        </tr>
                    </thead>

                    <tbody>
                        {isLoading && warehouses.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="app-table-empty">
                                    <Spinner animation="border" size="sm" className="me-2" />
                                    Loading warehouses...
                                </td>
                            </tr>
                        ) : warehouses.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="app-table-empty">
                                    No warehouses found.
                                </td>
                            </tr>
                        ) : (
                            warehouses.map((warehouse) => (
                                <tr key={warehouse._id}>
                                    <td>
                                        <div className="warehouse-name">
                                            <Image
                                                src={warehouse.imageUrl || default_image.src}
                                                alt={warehouse.name || "Warehouse"}
                                                className="global_table_image"
                                                width={42}
                                                height={42}
                                            />

                                            <Link
                                                href={`/wearhouse/singlewearhouse/${warehouse._id}`}
                                                className="app-cell-title text-decoration-none"
                                            >
                                                {warehouse.name}
                                            </Link>
                                        </div>
                                    </td>

                                    <td>
                                        {warehouse.code ? (
                                            <span className="app-chip is-gold">
                                                {warehouse.code}
                                            </span>
                                        ) : (
                                            <span className="app-muted">-</span>
                                        )}
                                    </td>

                                    <td>
                                        {warehouse.phone || <span className="app-muted">-</span>}
                                    </td>

                                    <td style={{ minWidth: 220 }}>
                                        {getAddress(warehouse.address)}
                                    </td>

                                    <td>
                                        <span
                                            className={`app-status ${warehouse.status?.toUpperCase() === "ACTIVE" ? "is-active" : "is-inactive"}`}
                                        >
                                            {warehouse.status?.toLowerCase() || "unknown"}
                                        </span>
                                    </td>

                                    <td>
                                        <div className="role-actions">
                                            <Link
                                                href={`/wearhouse/singlewearhouse/${warehouse._id}`}
                                                className="action-btn view-btn"
                                                title="View Warehouse"
                                                aria-label={`View ${warehouse.name}`}
                                            >
                                                <FiEye size={16} />
                                            </Link>

                                            <CommonButton
                                                type="button"
                                                className="action-btn delete-btn"
                                                title="Delete Warehouse"
                                                aria-label={`Delete ${warehouse.name}`}
                                                onClick={() => {
                                                    setDeleteWearHouseID(warehouse._id)
                                                    setDeleteWearHouseModal(true)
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

            <DeleteWearHouseModal
                setDeleteWearHouseID={setDeleteWearHouseID}
                deleteWearHouseModal={deleteWearHouseModal}
                setDeleteWearHouseModal={setDeleteWearHouseModal}
                deleteWearHouseID={deleteWearHouseID}
            />
        </div>
    );
};

export default AllWearHouse;