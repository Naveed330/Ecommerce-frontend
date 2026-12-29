/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useEffect, useState } from "react";
import {
  Alert,
  Col,
  Container,
  Row,
  Spinner,
} from "react-bootstrap";
import { useSelector } from "react-redux";
import { useParams } from "next/navigation";
import axios from "axios";
import { IoMdAdd } from "react-icons/io";
import Sidebar from "@/components/sidebar/Sidebar";
import "../../../roles/userRolesStyle.css";
import '../../../wearhouse/singlewearhouseStyle.css'
import AddWearHouseModal from "../../AddWearHouseModal";
import AllWearHouseusers from "../../AllWearHouseusers";

interface WarehouseAddress {
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
}

interface Warehouse {
  _id: string;
  name: string;
  code: string;
  address: WarehouseAddress;
  phone: string;
  imageUrl: string | null;
  coverImageUrl: string | null;
  status: string;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface WarehouseResponse {
  warehouse: Warehouse;
  users: any[];
  count: number;
}

const SingleWearhouse = () => {
  const params = useParams();
  const id = params?.id as string;
  const [openAddUserModal, setOpenAddUserModal] = useState(false)
  const token = useSelector(
    (state: any) => state.auth?.user?.token
  );

  const [warehouse, setWarehouse] = useState<Warehouse | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [count, setCount] = useState(0);
  // Bumped after assigning users so the details (and user list) are re-fetched.
  const [reloadKey, setReloadKey] = useState(0);


  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const getWarehouseDetails = async () => {
      if (!id || !token) return;

      try {
        setIsLoading(true);
        setError("");

        const response = await axios.get<WarehouseResponse>(
          `${process.env.NEXT_PUBLIC_API_URL}/warehouses/${id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = response.data;

        setWarehouse(data.warehouse);
        setUsers(data.users || []);
        setCount(data.count || 0);
      } catch (error: any) {
        console.error(
          "Error fetching warehouse details:",
          error
        );

        setError(
          error?.response?.data?.message ||
          "Failed to load warehouse details."
        );
      } finally {
        setIsLoading(false);
      }
    };

    getWarehouseDetails();
  }, [id, token, reloadKey]);


  return (
    <Container fluid className="p-0">
      <Row className="g-0">

        {/* Sidebar */}
        <Col md={2} lg={2} className="p-0">
          <Sidebar />
        </Col>

        {/* Main Content */}
        <Col md={10} lg={10} className="p-0">
          <div className="user-roles-content mt-3">

            {/* Page Header */}
            <div className="page-header">
              <div className="page-header-content">
                <h1>Warehouse Details</h1>
                <p>
                  Manage and control warehouse information
                </p>
              </div>
            </div>

            {/* Content */}
            <div>

              {/* Loading */}
              {isLoading && (
                <div className="text-center py-5">
                  <Spinner animation="border" />
                </div>
              )}

              {/* Error */}
              {!isLoading && error && (
                <Alert variant="danger">
                  {error}
                </Alert>
              )}

              {/* Warehouse */}
              {!isLoading && !error && warehouse && (
                <>
                  {/* Warehouse Header Card */}
                  <div className="warehouse-details-card mb-4">

                    <div className="warehouse-details-top">
                      <div className="warehouse-image-wrapper">

                        {warehouse.imageUrl ? (
                          <img
                            src={warehouse.imageUrl}
                            alt={warehouse.name}
                            className="warehouse-detail-image"
                          />
                        ) : (
                          <div className="warehouse-no-image">
                            No Image
                          </div>
                        )}

                      </div>

                      <div className="warehouse-main-info">
                        <div className="d-flex align-items-center gap-3">
                          <h2>
                            {warehouse.name}
                          </h2>

                          <span
                            className={`app-status ${warehouse.status === "ACTIVE"
                              ? "is-active"
                              : "is-inactive"
                              }`}
                          >
                            {warehouse.status?.toLowerCase()}
                          </span>
                        </div>

                        <p className="warehouse-code">
                          Code:{" "}
                          <strong>
                            {warehouse.code}
                          </strong>
                        </p>

                        <p className="warehouse-phone">
                          Phone:{" "}
                          {warehouse.phone || "-"}
                        </p>
                      </div>
                    </div>

                  </div>

                  {/* Information Cards */}
                  <Row className="g-4">

                    {/* Address */}
                    <Col md={8}>
                      <div className="warehouse-details-card h-100">

                        <div className="warehouse-card-header">
                          <h4>
                            Warehouse Address
                          </h4>
                        </div>

                        <div className="warehouse-card-body">

                          <div className="row">

                            <div className="col-md-6 mb-3">
                              <small>
                                Address Line 1
                              </small>
                              <p>
                                {warehouse.address?.addressLine1 ||
                                  "-"}
                              </p>
                            </div>

                            <div className="col-md-6 mb-3">
                              <small>
                                Address Line 2
                              </small>
                              <p>
                                {warehouse.address?.addressLine2 ||
                                  "-"}
                              </p>
                            </div>

                            <div className="col-md-6 mb-3">
                              <small>
                                City
                              </small>
                              <p>
                                {warehouse.address?.city ||
                                  "-"}
                              </p>
                            </div>

                            <div className="col-md-6 mb-3">
                              <small>
                                State
                              </small>
                              <p>
                                {warehouse.address?.state ||
                                  "-"}
                              </p>
                            </div>

                            <div className="col-md-6 mb-3">
                              <small>
                                Country
                              </small>
                              <p>
                                {warehouse.address?.country ||
                                  "-"}
                              </p>
                            </div>

                            <div className="col-md-6 mb-3">
                              <small>
                                Postal Code
                              </small>
                              <p>
                                {warehouse.address?.postalCode ||
                                  "-"}
                              </p>
                            </div>

                          </div>

                        </div>
                      </div>
                    </Col>

                    {/* Users */}
                    <Col md={4}>
                      <div className="warehouse-details-card h-100">

                        <div className="warehouse-card-header">
                          <h4>
                            Users <span className="app-chip is-gold ms-1">{count}</span>
                          </h4>
                          <button
                            type="button"
                            className="add-icon-btn"
                            title="Assign users"
                            aria-label="Assign users to this warehouse"
                            onClick={() => setOpenAddUserModal(true)}
                          >
                            <IoMdAdd size={20} />
                          </button>
                        </div>

                        <AllWearHouseusers warehouseId={warehouse._id} users={users} setUsers={setUsers} />
                      </div>
                    </Col>

                  </Row>
                </>
              )}

            </div>
          </div>
        </Col>
      </Row>

      <AddWearHouseModal
        setOpenAddUserModal={setOpenAddUserModal}
        openAddUserModal={openAddUserModal}
        warehouseId={id}
        onUsersAssigned={() => setReloadKey((key) => key + 1)}
      />
    </Container>
  );
};

export default SingleWearhouse;