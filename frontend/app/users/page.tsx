/* eslint-disable react-hooks/rules-of-hooks */
"use client";

import React, { useEffect, useState } from "react";
import { Container, Row, Col } from "react-bootstrap";
import { FiPlus } from "react-icons/fi";
import Sidebar from "@/components/sidebar/Sidebar";
import CommonButton from "@/components/commonButton/CommonButton";
import CreateUserModal from "./CreateUserModal";
import '../roles/userRolesStyle.css'
import './userStyle.css'
import { useDispatch, useSelector } from "react-redux";
import { getUsers } from "../redux/slices/userSlice";
import type { AppDispatch, RootState } from "../redux/store";
import AllUsers from "./AllUsers";

const users = () => {
    const [openUserModal, setOpenUserModal] = useState(false);
    const token = useSelector((state: RootState) => state.auth?.user?.token);
    const { users } = useSelector((state: RootState) => state.users);
    console.log(users, 'usersdata')
    const dispatch = useDispatch<AppDispatch>()

    useEffect(() => {
        if (token) {
            dispatch(getUsers())
        }
    }, [dispatch, token])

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
                                <h1>Users</h1>

                                <p>
                                    Manage admin users, their roles and account status
                                </p>
                            </div>

                            <CommonButton
                                type="button"
                                className="Common_add_button"
                                onClick={() => setOpenUserModal(true)}
                                leftIcon={<FiPlus size={16} />}
                            >
                                Add User
                            </CommonButton>

                        </div>

                    </div>

                    <AllUsers />
                </Col>
            </Row>

            <CreateUserModal
                openUserModal={openUserModal}
                setOpenUserModal={setOpenUserModal}
            />
        </Container>
    )
}

export default users