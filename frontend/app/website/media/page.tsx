"use client";

import React from "react";
import { Col, Container, Row } from "react-bootstrap";
import Sidebar from "@/components/sidebar/Sidebar";
import "../../roles/userRolesStyle.css";
import "../website-cms.css";

const MediaCms = () => {
    return (
        <div>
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
                                    <h1>Media</h1>
                                    <p>Manage images and files used across the website.</p>
                                </div>
                            </div>

                            <div className="cms-not-found">
                                <h2>Coming soon</h2>
                                <p>Media library management isn&apos;t available yet.</p>
                            </div>
                        </div>
                    </Col>
                </Row>
            </Container>
        </div>
    );
};

export default MediaCms;
