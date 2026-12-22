"use client"
import React, { useState } from 'react'
import { Col, Container, Row } from 'react-bootstrap'
import { FiPlus } from 'react-icons/fi'
import CommonButton from "@/components/commonButton/CommonButton"
import Sidebar from "@/components/sidebar/Sidebar"
import '../roles/userRolesStyle.css'
import CreateAttibutesModal from './CreateAttibutesModal'
import AllAttributes from './AllAttributes'
const Attributes = () => {
    const [openAttributesModal, setOpenAttributesModal] = useState(false)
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
                                    <h1>Attributes</h1>

                                    <p>
                                        Define attributes like size or color used to build product variants
                                    </p>
                                </div>

                                <CommonButton
                                    type="button"
                                    className="Common_add_button"
                                    onClick={() => setOpenAttributesModal(true)}
                                    leftIcon={<FiPlus size={16} />}
                                >
                                    Add Attribute
                                </CommonButton>

                            </div>
                        </div>

                        <AllAttributes/>
                    </Col>
                </Row>
            </Container>

            <CreateAttibutesModal openAttributesModal={openAttributesModal} setOpenAttributesModal={setOpenAttributesModal} />
        </div>
    )
}

export default Attributes