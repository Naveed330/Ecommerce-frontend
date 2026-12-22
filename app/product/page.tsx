"use client"
import React from 'react'
import { Col, Container, Row } from 'react-bootstrap'
import { FiLayers, FiPlus } from 'react-icons/fi'
import Sidebar from "@/components/sidebar/Sidebar"
import '../roles/userRolesStyle.css'
import CommonButton from "@/components/commonButton/CommonButton"
import Link from "next/link";
import AllProductsData from './AllProductsData'
const AllProducts = () => {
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
                                    <h1>Products</h1>

                                    <p>
                                        Manage your catalog, pricing, variants and inventory
                                    </p>
                                </div>
                                <div className="d-flex gap-2">
                                    <Link href="/product/collections">
                                        <CommonButton
                                            type="button"
                                            variant="outline"
                                            leftIcon={<FiLayers size={16} />}
                                        >
                                            Collections
                                        </CommonButton>
                                    </Link>
                                    <Link href="/product/createproduct">
                                        <CommonButton
                                            type="button"
                                            className="Common_add_button"
                                            leftIcon={<FiPlus size={16} />}
                                        >
                                            Add Product
                                        </CommonButton>
                                    </Link>
                                </div>

                            </div>
                        </div>

                        <AllProductsData/>
                    </Col>
                </Row>
            </Container>

        </div>
    )
}

export default AllProducts