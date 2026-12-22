"use client";

import React from "react";
import { useParams, useSearchParams } from "next/navigation";
import Sidebar from "@/components/sidebar/Sidebar";
import CommonButton from "@/components/commonButton/CommonButton";
import { useSelector } from "react-redux";
import type { RootState } from "@/app/redux/store";
import { Col, Container, Row } from "react-bootstrap";
import '../../userRolesStyle.css'
const EditRoleDetails = () => {
    const searchParams = useSearchParams();
    const params = useParams();
    const { permissions } = useSelector((state: RootState) => state.permissions);
    const roleId = params.id as string;

    const roleParam = searchParams.get("role");

    const role = roleParam ? JSON.parse(decodeURIComponent(roleParam)) : null;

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

                        <div className="page-header">
                            <div className="page-header-content">
                                <h1>Edit Role</h1>

                                <p>
                                    Review and update this role&apos;s permissions.
                                </p>
                            </div>

                            <CommonButton
                                type="button"
                                className="Common_add_button"
                            >
                                Update Role
                            </CommonButton>

                        </div>
                        {role && (
                            <div className="app-card">
                                <div className="app-card-header">
                                    <div className="app-cell-with-avatar">
                                        <span className="app-avatar" aria-hidden="true">
                                            {role.name?.charAt(0)?.toUpperCase()}
                                        </span>
                                        <div>
                                            <h3 className="text-capitalize">{role.name}</h3>
                                            <p>
                                                {role.permissions?.length || 0} permission
                                                {(role.permissions?.length || 0) === 1 ? "" : "s"} assigned
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="app-card-body">
                                    {role.permissions?.length > 0 ? (
                                        <div className="app-chip-list">
                                            {role.permissions.map(
                                                (permission: { _id?: string; module?: string; action?: string; name?: string }, index: number) => (
                                                    <span
                                                        key={permission._id || index}
                                                        className="app-chip text-capitalize"
                                                    >
                                                        {permission.module && permission.action
                                                            ? `${permission.module} - ${permission.action}`
                                                            : permission.name}
                                                    </span>
                                                )
                                            )}
                                        </div>
                                    ) : (
                                        <span className="app-muted">No permissions assigned.</span>
                                    )}
                                </div>
                            </div>
                        )}

                    </div>
                </Col>
            </Row >
        </Container>
    );
};

export default EditRoleDetails;