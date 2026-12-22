"use client"
import React, { useState } from 'react'
import { Col, Container, Row } from 'react-bootstrap'
import { FiPlus } from 'react-icons/fi'
import Sidebar from "@/components/sidebar/Sidebar"
import CommonButton from "@/components/commonButton/CommonButton"
import '../roles/userRolesStyle.css'
import CreateCategoryModal from './CreateCategoryModal'
import AllCategories from './AllCategories'

const Category = () => {
    const [openCategoryModal, setopenCategoryModal] = useState(false)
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
                                    <h1>Categories</h1>

                                    <p>
                                        Organize products into categories for browsing and filtering
                                    </p>
                                </div>

                                <CommonButton
                                    type="button"
                                    className="Common_add_button"
                                    onClick={()=>setopenCategoryModal(true)}
                                    leftIcon={<FiPlus size={16} />}
                                >
                                    Add Category
                                </CommonButton>

                            </div>

                        </div>

                        <AllCategories/>
                    </Col>
                </Row>
            </Container>

            <CreateCategoryModal setopenCategoryModal={setopenCategoryModal} openCategoryModal={openCategoryModal} />
        </div>
    )
}

export default Category