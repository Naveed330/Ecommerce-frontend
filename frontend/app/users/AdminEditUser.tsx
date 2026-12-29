"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Alert, Col, Form, Modal, Row } from "react-bootstrap";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import CommonInputField from "@/components/commonInputField/CommonInputField";
import type { AppDispatch, RootState } from "../redux/store";
import { getRoles } from "../redux/slices/roleSlice";
import { getUsers, type User } from "../redux/slices/userSlice";
import { isSuperAdmin } from "./roleAccess";

export default function AdminEditUser({ user, onClose }: { user: User; onClose: () => void }) {
  const dispatch = useDispatch<AppDispatch>();
  const auth = useSelector((state: RootState) => state.auth.user);
  const { roles, isLoading: rolesLoading, error: rolesError } = useSelector((state: RootState) => state.roles);
  const canEditSensitive = isSuperAdmin(auth?.user?.role?.name);
  const [form, setForm] = useState({
    firstName: user.firstName ?? "",
    lastName: user.lastName ?? "",
    email: user.email ?? "",
    phone: user.phone ?? "",
    status: user.status ?? "ACTIVE",
    role: user.role?._id ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (auth?.token && canEditSensitive) dispatch(getRoles());
  }, [auth?.token, canEditSensitive, dispatch]);

  const change = (key: keyof typeof form, value: string) =>
    setForm((previous) => ({ ...previous, [key]: value }));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!auth?.token || saving) return;
    setError("");
    setSaving(true);
    try {
      const payload = {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: form.phone.trim(),
        status: form.status,
        ...(canEditSensitive ? { email: form.email.trim(), role: form.role } : {}),
      };
      await axios.put(`${process.env.NEXT_PUBLIC_API_URL}/users/${user._id}`, payload, {
        headers: { Authorization: `Bearer ${auth.token}` },
      });
      await dispatch(getUsers());
      onClose();
    } catch (err) {
      setError(axios.isAxiosError(err) ? err.response?.data?.message || "Failed to update user" : "Failed to update user");
    } finally {
      setSaving(false);
    }
  };

  const availableRoles = roles.filter((role) => canEditSensitive || !isSuperAdmin(role.name));

  return (
    <Modal show onHide={onClose} centered size="lg" backdrop={saving ? "static" : true} keyboard={!saving}>
      <Modal.Header closeButton={!saving}>
        <Modal.Title>Edit User</Modal.Title>
      </Modal.Header>
      <Form onSubmit={submit}>
        <Modal.Body>
          {error && <Alert variant="danger">{error}</Alert>}
          <Row className="g-3">
            <Col md={6}>
              <CommonInputField label="First Name" required value={form.firstName}
                onChange={(e) => change("firstName", e.target.value)} />
            </Col>
            <Col md={6}>
              <CommonInputField label="Last Name" required value={form.lastName}
                onChange={(e) => change("lastName", e.target.value)} />
            </Col>
            <Col md={6}>
              <CommonInputField label="Email" type="email" required value={form.email}
                disabled={!canEditSensitive} onChange={(e) => change("email", e.target.value)} />
            </Col>
            <Col md={6}>
              <CommonInputField label="Phone" type="tel" value={form.phone}
                onChange={(e) => change("phone", e.target.value)} />
            </Col>
            <Col md={6}>
              <Form.Group controlId="edit-user-status">
                <Form.Label>Status</Form.Label>
                <Form.Select value={form.status} onChange={(e) => change("status", e.target.value)}>
                  {["ACTIVE", "INACTIVE", "BLOCKED"].map((status) => <option key={status}>{status}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group controlId="edit-user-role">
                <Form.Label>Role</Form.Label>
                {canEditSensitive ? (
                  <Form.Select required value={form.role} disabled={rolesLoading || saving}
                    onChange={(e) => change("role", e.target.value)}>
                    <option value="">Select role</option>
                    {user.role && !availableRoles.some((role) => role._id === user.role?._id) &&
                      <option value={user.role._id}>{user.role.name}</option>}
                    {availableRoles.map((role) => <option key={role._id} value={role._id}>{role.name}</option>)}
                  </Form.Select>
                ) : (
                  <Form.Control disabled value={isSuperAdmin(user.role?.name) ? "Restricted role" : user.role?.name || "-"} />
                )}
                {canEditSensitive && rolesError && <Form.Text className="text-danger">{rolesError}</Form.Text>}
              </Form.Group>
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="btn btn-secondary" disabled={saving} onClick={onClose}>Close</button>
          <button type="submit" className="btn btn-primary" disabled={saving || !auth?.token}>
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
