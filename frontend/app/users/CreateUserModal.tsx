/* eslint-disable @typescript-eslint/no-explicit-any */

"use client";

import React, { useState } from "react";
import { Modal, Row, Col } from "react-bootstrap";
import Select from "react-select";
import axios from "axios";
import { useDispatch, useSelector } from "react-redux";

import CommonInputField from "@/components/commonInputField/CommonInputField";
import CommonButton from "@/components/commonButton/CommonButton";
import type { AppDispatch } from "../redux/store";
import { getUsers } from "../redux/slices/userSlice";
import { isSuperAdmin } from "./roleAccess";

interface Role {
  _id: string;
  name: string;
}

interface RootState {
  roles: {
    roles: Role[];
  };
  auth: {
    user?: {
      token?: string;
    };
  };
}

interface CreateUserModalProps {
  openUserModal: boolean;
  setOpenUserModal: React.Dispatch<React.SetStateAction<boolean>>;
}

interface FormData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  status: string;
  role: string;
}

interface FormErrors {
  firstName?: string;
  lastName?: string;
  email?: string;
  password?: string;
  role?: string;
}

const CreateUserModal = ({
  openUserModal,
  setOpenUserModal,
}: CreateUserModalProps) => {
  const { roles } = useSelector((state: RootState) => state.roles);

  const token = useSelector(
    (state: RootState) => state.auth?.user?.token
  );
  const loggedInRole = useSelector((state: import("../redux/store").RootState) => state.auth.user?.user?.role?.name);
  const dispatch = useDispatch<AppDispatch>();

  const [formData, setFormData] = useState<FormData>({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
    status: "ACTIVE",
    role: "",
  });

  const statusOptions = [
    {
      value: "ACTIVE",
      label: "ACTIVE",
    },
    {
      value: "INACTIVE",
      label: "INACTIVE",
    },
    {
      value: "BLOCKED",
      label: "BLOCKED",
    },
  ];

  const [errors, setErrors] = useState<FormErrors>({});
  const [loading, setLoading] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (value.trim()) {
      setErrors((prev) => ({
        ...prev,
        [name]: "",
      }));
    }
  };

  const validateForm = () => {
    const newErrors: FormErrors = {};

    if (!formData.firstName.trim()) {
      newErrors.firstName = "First name is required";
    }

    if (!formData.lastName.trim()) {
      newErrors.lastName = "Last name is required";
    }

    if (!formData.email.trim()) {
      newErrors.email = "Email is required";
    } else if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)
    ) {
      newErrors.email = "Please enter a valid email";
    }

    if (!formData.password.trim()) {
      newErrors.password = "Password is required";
    } else if (formData.password.length < 6) {
      newErrors.password =
        "Password must be at least 6 characters";
    }

    if (!formData.role) {
      newErrors.role = "Role is required";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  const handleRoleChange = (
    selectedOption: { value: string; label: string } | null
  ) => {
    const roleId = selectedOption?.value || "";

    setFormData((prev) => ({
      ...prev,
      role: roleId,
    }));

    if (roleId) {
      setErrors((prev) => ({
        ...prev,
        role: "",
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);

      const response = await axios.post(
        `${process.env.NEXT_PUBLIC_API_URL}/users`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      console.log("User created successfully:", response.data);
      dispatch(getUsers());

      setFormData({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        password: "",
        status: "ACTIVE",
        role: "",
      });

      setErrors({});
      setOpenUserModal(false);

    } catch (error: any) {
      console.error(
        "Create user error:",
        error?.response?.data || error
      );

      // Optional backend error
      const message =
        error?.response?.data?.message ||
        "Failed to create user";

      console.error(message);

    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (loading) return;

    setErrors({});
    setOpenUserModal(false);
  };

  const roleOptions =
    roles?.filter((role) => isSuperAdmin(loggedInRole) || !isSuperAdmin(role.name)).map((role) => ({
      value: role._id,
      label: role.name,
    })) || [];

  return (
    <Modal
      show={openUserModal}
      onHide={handleClose}
      centered
      size="lg"
      backdrop="static"
    >
      <Modal.Header closeButton>
        <Modal.Title>Create User</Modal.Title>
      </Modal.Header>

      <form onSubmit={handleSubmit}>
        <Modal.Body>
          <Row className="g-3">

            {/* First Name */}
            <Col md={6}>
              <CommonInputField
                label="First Name *"
                name="firstName"
                type="text"
                placeholder="Enter first name"
                value={formData.firstName}
                onChange={handleChange}
              />

              {errors.firstName && (
                <small className="text-danger">
                  {errors.firstName}
                </small>
              )}
            </Col>

            {/* Last Name */}
            <Col md={6}>
              <CommonInputField
                label="Last Name *"
                name="lastName"
                type="text"
                placeholder="Enter last name"
                value={formData.lastName}
                onChange={handleChange}
              />

              {errors.lastName && (
                <small className="text-danger">
                  {errors.lastName}
                </small>
              )}
            </Col>

            {/* Email */}
            <Col md={6}>
              <CommonInputField
                label="Email *"
                name="email"
                type="email"
                placeholder="Enter email"
                value={formData.email}
                onChange={handleChange}
              />

              {errors.email && (
                <small className="text-danger">
                  {errors.email}
                </small>
              )}
            </Col>

            {/* Phone */}
            <Col md={6}>
              <CommonInputField
                label="Phone"
                name="phone"
                type="text"
                placeholder="Enter phone number"
                value={formData.phone}
                onChange={handleChange}
              />
            </Col>

            {/* Password */}
            <Col md={6}>
              <CommonInputField
                label="Password *"
                name="password"
                type="password"
                placeholder="Enter password"
                value={formData.password}
                onChange={handleChange}
              />

              {errors.password && (
                <small className="text-danger">
                  {errors.password}
                </small>
              )}
            </Col>

            {/* Status */}
            <Col md={6}>
              <Select
                options={statusOptions}
                value={
                  statusOptions.find(
                    (option) => option.value === formData.status
                  ) || null
                }
                onChange={(selectedOption) => {
                  setFormData((prev) => ({
                    ...prev,
                    status: selectedOption?.value || "ACTIVE",
                  }));
                }}
                placeholder="Select status"
                isSearchable={false}
                classNamePrefix="status-select"
              />
            </Col>

            {/* Role */}
            <Col md={12}>
              <label className="form-label">
                Role{" "}
                <span className="text-danger">*</span>
              </label>

              <Select
                options={roleOptions}
                value={
                  roleOptions.find(
                    (option) =>
                      option.value ===
                      formData.role
                  ) || null
                }
                onChange={handleRoleChange}
                placeholder="Select role"
                isSearchable
                classNamePrefix="role-select"
              />

              {errors.role && (
                <small className="text-danger">
                  {errors.role}
                </small>
              )}
            </Col>
          </Row>
        </Modal.Body>

        <Modal.Footer>
          <div className="role-modal-actions">
            <CommonButton
              type="button"
              className="role-btn role-btn-close"
              onClick={handleClose}
            >
              Close
            </CommonButton>

            <CommonButton
              type="submit"
              className="role-btn role-btn-create"
            >
              Create User
            </CommonButton>
          </div>
        </Modal.Footer>
      </form>
    </Modal>
  );
};

export default CreateUserModal;
