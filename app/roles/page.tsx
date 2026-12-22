
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import Sidebar from "@/components/sidebar/Sidebar";
import CommonButton from "@/components/commonButton/CommonButton";
import CreateRoleModal from "./CreateRoleModal";

import "./userRolesStyle.css";

import { getRoles } from "../redux/slices/roleSlice";
import { getPermissions } from "../redux/slices/permissionSlice";
import type { AppDispatch } from "../redux/store";
import AllRoles from "./AllRoles";
import { Col, Container, Row } from "react-bootstrap";
import { FiPlus } from "react-icons/fi";

const UserRoles = () => {
  const [openRoleModal, setOpenRoleModal] = useState<boolean>(false);

  const token = useSelector(
    (state: any) => state.auth?.user?.token
  );

  const dispatch = useDispatch<AppDispatch>();

  useEffect(() => {
    if (!token) return;

    dispatch(getRoles());
    dispatch(getPermissions());
  }, [dispatch, token]);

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
                <h1>Roles &amp; Permissions</h1>

                <p>
                  Control what each role can view and manage
                </p>
              </div>

              <CommonButton
                type="button"
                className="Common_add_button"
                onClick={() => setOpenRoleModal(true)}
                leftIcon={<FiPlus size={16} />}
              >
                Add Role
              </CommonButton>
            </div>

            <AllRoles />

          </div>
        </Col>

      </Row>

      {/* Modal */}
      <CreateRoleModal
        openRoleModal={openRoleModal}
        setOpenRoleModal={setOpenRoleModal}
      />

    </Container>
  );
};

export default UserRoles;