"use client"
import React, { useState } from 'react'
import { Col, Container, Row } from 'react-bootstrap'
import { FiPlus } from 'react-icons/fi'
import Sidebar from "@/components/sidebar/Sidebar"
import '../roles/userRolesStyle.css'
import CommonButton from "@/components/commonButton/CommonButton"
import CreateWearHouseModal from './CreateWearHouseModal'
import AllWearHouse from './AllWearHouse'
const Wearhouse = () => {
    const [openWearHouseModal, setOpenWearHouseModal] = useState(false)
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
                                    <h1>Warehouses</h1>

                                    <p>
                                        Manage warehouse locations, contacts and assigned staff
                                    </p>
                                </div>

                                <CommonButton
                                    type="button"
                                    className="Common_add_button"
                                    onClick={()=>setOpenWearHouseModal(true)}
                                    leftIcon={<FiPlus size={16} />}
                                >
                                    Add Warehouse
                                </CommonButton>

                            </div>

                        </div>

                        <AllWearHouse/>

                    </Col>
                </Row>
            </Container>

            <CreateWearHouseModal
            openWearHouseModal={openWearHouseModal}
            setOpenWearHouseModal={setOpenWearHouseModal}
            />
        </div>
    )
}

export default Wearhouse