"use client";

import { useEffect, useState } from "react";
import { Col, Container, Row, Table } from "react-bootstrap";
import { FiRefreshCw, FiSearch, FiUsers } from "react-icons/fi";
import Sidebar from "@/components/sidebar/Sidebar";
import { errorMessage, useAuthConfig } from "../website/landing-page/cmsApi";
import { listCustomers, type AdminCustomer } from "./customersApi";
import "../roles/userRolesStyle.css";
import "./customers.css";

const PAGE_SIZE = 20;

export default function CustomersPage() {
  const authConfig = useAuthConfig();
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [search, setSearch] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [loadedKey, setLoadedKey] = useState("");
  const [error, setError] = useState("");
  const requestKey = JSON.stringify([page, refresh, search]);
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const nextSearch = searchDraft.trim();
      if (nextSearch !== search) {
        setSearch(nextSearch);
        setPage(1);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search, searchDraft]);

  useEffect(() => {
    let cancelled = false;
    listCustomers(authConfig, { page, limit: PAGE_SIZE, search: search || undefined })
      .then((result) => {
        if (cancelled) return;
        setCustomers(result.customers);
        setTotal(result.total);
        setTotalPages(result.totalPages);
        setError("");
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(errorMessage(loadError, "Unable to load customers."));
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey);
      });
    return () => {
      cancelled = true;
    };
  }, [authConfig, page, refresh, requestKey, search]);

  return (
    <Container fluid className="p-0">
      <Row className="g-0">
        <Col md={2} lg={2} className="p-0"><Sidebar /></Col>
        <Col md={10} lg={10} className="p-0">
          <main className="user-roles-content mt-3">
            <header className="page-header">
              <div className="page-header-content">
                <h1>Customers</h1>
                <p>Storefront accounts, contact details and order activity</p>
              </div>
              <button
                type="button"
                className="customers-refresh"
                onClick={() => setRefresh((value) => value + 1)}
                disabled={loading}
              >
                <FiRefreshCw className={loading ? "customers-spinning" : undefined} />
                Refresh
              </button>
            </header>

            <section className="customers-panel" aria-label="Storefront customers">
              <div className="customers-toolbar">
                <div className="customers-count"><FiUsers /> {total} customer{total === 1 ? "" : "s"}</div>
                <label className="customers-search">
                  <FiSearch aria-hidden="true" />
                  <input
                    type="search"
                    placeholder="Search name, email or phone"
                    value={searchDraft}
                    onChange={(event) => setSearchDraft(event.target.value)}
                    aria-label="Search customers"
                  />
                </label>
              </div>
              {error && <p className="customers-error" role="alert">{error}</p>}
              <div className="customers-table-wrap">
                <Table responsive className="customers-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Phone</th>
                      <th>Account</th>
                      <th>Orders</th>
                      <th>Joined</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.map((customer) => (
                      <tr key={customer._id}>
                        <td>
                          <strong>{[customer.firstName, customer.lastName].filter(Boolean).join(" ") || "—"}</strong>
                          <span>{customer.email}</span>
                        </td>
                        <td>{customer.phone || "—"}</td>
                        <td>
                          <span className={`customers-status is-${customer.status.toLowerCase()}`}>{customer.status}</span>
                          <small className="customers-provider">
                            {customer.authProviders.length ? customer.authProviders.join(" · ") : "LOCAL"}
                            {customer.emailVerified ? " · Verified" : ""}
                          </small>
                        </td>
                        <td>{customer.orderCount}</td>
                        <td>{new Date(customer.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                    {!loading && customers.length === 0 && (
                      <tr><td colSpan={5} className="customers-empty">No customers found.</td></tr>
                    )}
                    {loading && customers.length === 0 && (
                      <tr><td colSpan={5} className="customers-empty">Loading customers…</td></tr>
                    )}
                  </tbody>
                </Table>
              </div>
              <footer className="customers-pagination">
                <span>Showing {customers.length ? (page - 1) * PAGE_SIZE + 1 : 0}–{Math.min(page * PAGE_SIZE, total)} of {total}</span>
                <div>
                  <button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1 || loading}>
                    Previous
                  </button>
                  <span>{page} / {Math.max(totalPages, 1)}</span>
                  <button type="button" onClick={() => setPage((value) => Math.min(totalPages, value + 1))} disabled={page >= totalPages || loading}>
                    Next
                  </button>
                </div>
              </footer>
            </section>
          </main>
        </Col>
      </Row>
    </Container>
  );
}
