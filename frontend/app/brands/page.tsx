"use client"
import React, { useState } from 'react'
import { Col, Container, Row } from 'react-bootstrap'
import { FiPlus } from 'react-icons/fi'
import CommonButton from "@/components/commonButton/CommonButton"
import Sidebar from "@/components/sidebar/Sidebar"
import '../roles/userRolesStyle.css'
import CreateBrandsModal from './CreateBrandsModal'
import AllBrands from './AllBrands'
const Brands = () => {
    const [openBrandsModal, setOpenBrandsModal] = useState(false)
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
                                    <h1>Brands</h1>

                                    <p>
                                        Manage the brands available in your catalog
                                    </p>
                                </div>

                                <CommonButton
                                    type="button"
                                    className="Common_add_button"
                                    onClick={() => setOpenBrandsModal(true)}
                                    leftIcon={<FiPlus size={16} />}
                                >
                                    Add Brand
                                </CommonButton>

                            </div>
                        </div>

                        <AllBrands />
                    </Col>
                </Row>
            </Container>

            <CreateBrandsModal setOpenBrandsModal={setOpenBrandsModal} openBrandsModal={openBrandsModal} />
        </div>
    )
}

export default Brands