"use client";

import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { Form, Table } from "react-bootstrap";
import { FiTrash2 } from "react-icons/fi";
import CommonButton from "@/components/commonButton/CommonButton";
import { getApiBase } from "../landingPageTypes";
import { errorMessage, useAuthConfig } from "./cmsApi";

interface Subscriber {
    _id: string;
    email: string;
    status: "SUBSCRIBED" | "UNSUBSCRIBED";
    source?: string;
    createdAt?: string;
}

const PAGE_SIZE = 20;

const NewsletterSubscribers = () => {
    const authConfig = useAuthConfig();
    const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState("");
    const [query, setQuery] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const fetchPage = useCallback(
        () =>
            axios
                .get<{ subscribers: Subscriber[]; total: number }>(`${getApiBase()}/newsletter/subscribers`, {
                    ...authConfig,
                    params: { page, limit: PAGE_SIZE, search: query || undefined },
                })
                .then(({ data }) => data),
        [authConfig, page, query],
    );

    const apply = (data: { subscribers?: Subscriber[]; total?: number }) => {
        setSubscribers(data.subscribers ?? []);
        setTotal(data.total ?? 0);
        setError("");
    };

    const load = async () => {
        try {
            apply(await fetchPage());
        } catch (err) {
            setError(errorMessage(err, "Failed to load subscribers."));
        }
    };

    useEffect(() => {
        let cancelled = false;
        fetchPage()
            .then((data) => {
                if (cancelled) return;
                setSubscribers(data.subscribers ?? []);
                setTotal(data.total ?? 0);
                setError("");
            })
            .catch((err) => {
                if (!cancelled) setError(errorMessage(err, "Failed to load subscribers."));
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [fetchPage]);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            setPage(1);
            setQuery(search.trim());
        }, 350);
        return () => window.clearTimeout(timer);
    }, [search]);

    const remove = async (subscriber: Subscriber) => {
        if (!window.confirm(`Remove ${subscriber.email} from the newsletter list?`)) return;
        try {
            await axios.delete(`${getApiBase()}/newsletter/subscribers/${subscriber._id}`, authConfig);
            await load();
        } catch (err) {
            setError(errorMessage(err, "Failed to delete subscriber."));
        }
    };

    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    return (
        <div className="app-table-card mt-3">
            <div className="app-table-toolbar">
                <span>
                    Subscribers: <strong>{total}</strong>
                </span>
                <Form.Control
                    size="sm"
                    style={{ maxWidth: 260 }}
                    placeholder="Search email…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
            </div>
            {error && (
                <div className="app-alert is-error m-3" role="alert">
                    {error}
                </div>
            )}
            <div className="table-responsive">
                <Table hover className="app-table align-middle mb-0">
                    <thead>
                        <tr>
                            <th>Email</th>
                            <th>Status</th>
                            <th>Source</th>
                            <th>Subscribed</th>
                            <th className="text-end">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {subscribers.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="app-table-empty">
                                    {loading ? "Loading…" : "No subscribers yet."}
                                </td>
                            </tr>
                        ) : (
                            subscribers.map((subscriber) => (
                                <tr key={subscriber._id}>
                                    <td>{subscriber.email}</td>
                                    <td>
                                        <span
                                            className={`cms-status-pill ${subscriber.status === "SUBSCRIBED" ? "is-on" : "is-off"}`}
                                        >
                                            {subscriber.status === "SUBSCRIBED" ? "Subscribed" : "Unsubscribed"}
                                        </span>
                                    </td>
                                    <td className="app-muted">{subscriber.source || "—"}</td>
                                    <td className="app-muted">
                                        {subscriber.createdAt ? new Date(subscriber.createdAt).toLocaleDateString() : "—"}
                                    </td>
                                    <td>
                                        <div className="role-actions">
                                            <CommonButton
                                                type="button"
                                                className="action-btn delete-btn"
                                                aria-label="Delete subscriber"
                                                onClick={() => remove(subscriber)}
                                            >
                                                <FiTrash2 size={16} />
                                            </CommonButton>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </Table>
            </div>
            {totalPages > 1 && (
                <div className="cms-pagination">
                    <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                        Previous
                    </button>
                    <span>
                        Page {page} of {totalPages}
                    </span>
                    <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                        Next
                    </button>
                </div>
            )}
        </div>
    );
};

export default NewsletterSubscribers;
