"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { Container, Row, Col } from "react-bootstrap";
import { useDispatch, useSelector } from "react-redux";
import {
    FiArrowRight,
    FiAlertTriangle,
    FiBox,
    FiClock,
    FiCreditCard,
    FiDollarSign,
    FiFolder,
    FiGrid,
    FiPackage,
    FiPlus,
    FiRefreshCw,
    FiShield,
    FiShoppingCart,
    FiSliders,
    FiTag,
    FiTrendingUp,
    FiUsers,
} from "react-icons/fi";

import Sidebar from "@/components/sidebar/Sidebar";
import type { AppDispatch, RootState } from "../redux/store";
import { getproducts } from "../redux/slices/productSlice";
import { getwearhouse } from "../redux/slices/wearhouseSlice";
import { getUsers } from "../redux/slices/userSlice";
import { getRoles } from "../redux/slices/roleSlice";
import { getCategories } from "../redux/slices/categorySlice";
import { getbrands } from "../redux/slices/brandsSlice";
import { getAttributes } from "../redux/slices/attributeSlice";
import { errorMessage, useAuthConfig } from "../website/landing-page/cmsApi";
import { getStoreDashboardSummary, type StoreDashboardSummary } from "../orders/ordersApi";
import "../roles/userRolesStyle.css";
import "./dashboardStyle.css";

// Some slices hold the raw API object (e.g. { count, categories }) rather than an array.
const countOf = (value: unknown, listKey?: string): number => {
    if (Array.isArray(value)) return value.length;
    if (value && typeof value === "object") {
        const record = value as Record<string, unknown>;
        if (typeof record.count === "number") return record.count;
        if (listKey && Array.isArray(record[listKey])) {
            return (record[listKey] as unknown[]).length;
        }
    }
    return 0;
};

const Dashboard = () => {
    const dispatch = useDispatch<AppDispatch>();
    const authConfig = useAuthConfig();
    const token = useSelector((state: RootState) => state.auth.user?.token);
    const userName = useSelector((state: RootState) => state.auth.user?.user?.name);

    const products = useSelector((state: RootState) => state.products.products);
    const warehouses = useSelector((state: RootState) => state.wearhouse.wearhouse);
    const users = useSelector((state: RootState) => state.users.users);
    const roles = useSelector((state: RootState) => state.roles.roles);
    const categories = useSelector((state: RootState) => state.category.category);
    const brands = useSelector((state: RootState) => state.brands.brands);
    const attributes = useSelector((state: RootState) => state.attribute.attribute);
    const [summary, setSummary] = React.useState<StoreDashboardSummary | null>(null);
    const [summaryLoading, setSummaryLoading] = React.useState(false);
    const [summaryError, setSummaryError] = React.useState("");
    const [summaryRefresh, setSummaryRefresh] = React.useState(0);
    const [chartCurrency, setChartCurrency] = React.useState("");

    useEffect(() => {
        if (!token) return;

        dispatch(getproducts());
        dispatch(getwearhouse());
        dispatch(getUsers());
        dispatch(getRoles());
        dispatch(getCategories());
        dispatch(getbrands());
        dispatch(getAttributes());
    }, [dispatch, token]);

    useEffect(() => {
        if (!token) return;
        let cancelled = false;
        getStoreDashboardSummary(authConfig)
            .then((result) => {
                if (!cancelled) {
                    setSummary(result);
                    setSummaryError("");
                }
            })
            .catch((error: unknown) => {
                if (!cancelled) setSummaryError(errorMessage(error, "Unable to load the ecommerce summary."));
            })
            .finally(() => {
                if (!cancelled) setSummaryLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [authConfig, summaryRefresh, token]);

    const resourceStats = [
        { label: "Products", value: countOf(products), href: "/product", icon: <FiBox /> },
        { label: "Warehouses", value: countOf(warehouses, "warehouses"), href: "/wearhouse", icon: <FiGrid /> },
        { label: "Users", value: countOf(users), href: "/users", icon: <FiUsers /> },
        { label: "Roles", value: countOf(roles), href: "/roles", icon: <FiShield /> },
    ];

    const catalog = [
        { label: "Categories", value: countOf(categories, "categories"), href: "/category", icon: <FiFolder /> },
        { label: "Brands", value: countOf(brands), href: "/brands", icon: <FiTag /> },
        { label: "Attributes", value: countOf(attributes, "attributes"), href: "/attributes", icon: <FiSliders /> },
    ];

    const ecommerceStats = summary?.stats;
    const isSummaryLoading = summaryLoading || (Boolean(token) && !summary && !summaryError);
    const currencies = Array.from(new Set([
        ...(ecommerceStats?.revenue.map((item) => item.currency) ?? []),
        ...(ecommerceStats?.dailySales.flatMap((day) => day.revenue.map((item) => item.currency)) ?? []),
    ])).sort();
    const activeCurrency = currencies.includes(chartCurrency) ? chartCurrency : currencies[0] ?? "AED";
    const salesDays = ecommerceStats?.dailySales ?? [];
    const salesValues = salesDays.map((day) =>
        day.revenue.find((item) => item.currency === activeCurrency)?.total ?? 0,
    );
    const maxSales = Math.max(...salesValues, 0);
    const chartWidth = 720;
    const chartHeight = 250;
    const chartLeft = 54;
    const chartRight = 14;
    const chartTop = 18;
    const chartBottom = 34;
    const plotWidth = chartWidth - chartLeft - chartRight;
    const plotHeight = chartHeight - chartTop - chartBottom;
    const chartPoints = salesValues.map((value, index) => ({
        x: chartLeft + (salesValues.length <= 1 ? plotWidth / 2 : (index / (salesValues.length - 1)) * plotWidth),
        y: chartTop + plotHeight - (value / (maxSales || 1)) * plotHeight,
        value,
        date: salesDays[index]?.date ?? "",
    }));
    const salesLine = chartPoints.map((point, index) =>
        `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`,
    ).join(" ");
    const salesArea = chartPoints.length
        ? `${salesLine} L ${chartPoints[chartPoints.length - 1].x} ${chartTop + plotHeight} L ${chartPoints[0].x} ${chartTop + plotHeight} Z`
        : "";
    const statusEntries = Object.entries(ecommerceStats?.byStatus ?? {}).filter(([, count]) => count > 0);
    const statusTotal = statusEntries.reduce((sum, [, count]) => sum + count, 0);
    let statusDegrees = 0;
    const statusGradient = statusTotal
        ? `conic-gradient(${statusEntries.map(([, count], index) => {
            const start = statusDegrees;
            statusDegrees += (count / statusTotal) * 360;
            return `${["#c39a43", "#202a44", "#35a77c", "#6395d6", "#9d7bd4", "#e1845f", "#d9dee8"][index % 7]} ${start}deg ${statusDegrees}deg`;
        }).join(", ")})`
        : "conic-gradient(#e9edf3 0deg 360deg)";
    const paidRevenue = ecommerceStats?.revenue.length
        ? ecommerceStats.revenue
            .map((item) => new Intl.NumberFormat("en-AE", { style: "currency", currency: item.currency }).format(item.total))
            .join(" / ")
        : "—";
    const primaryMetrics = [
        { label: "Total orders", value: ecommerceStats?.totalOrders ?? "—", hint: "All active storefront orders", icon: <FiShoppingCart />, href: "/orders", tone: "gold" },
        { label: "Paid revenue", value: paidRevenue, hint: "Successful payments", icon: <FiDollarSign />, href: "/orders", tone: "green" },
        { label: "To fulfil", value: ecommerceStats?.awaitingFulfilment ?? "—", hint: "Confirmed and processing", icon: <FiPackage />, href: "/orders", tone: "blue" },
        { label: "Customers", value: ecommerceStats?.customers ?? "—", hint: "Registered customer accounts", icon: <FiUsers />, href: "/customers", tone: "purple" },
    ];
    const secondaryMetrics = [
        { label: "Today", value: ecommerceStats?.today ?? "—", icon: <FiClock />, href: "/orders" },
        { label: "Paid orders", value: ecommerceStats?.paidOrders ?? "—", icon: <FiCreditCard />, href: "/orders" },
        { label: "Awaiting payment", value: ecommerceStats?.pendingPayments ?? "—", icon: <FiClock />, href: "/orders" },
        { label: "Active products", value: ecommerceStats?.activeProducts ?? "—", icon: <FiBox />, href: "/product" },
        { label: "Stock alerts", value: ecommerceStats?.stockShortfall ?? "—", icon: <FiAlertTriangle />, href: "/orders" },
    ];

    const quickActions = [
        { label: "Create a product", description: "Add a product with variants and stock", href: "/product/createproduct" },
        { label: "Manage warehouses", description: "Locations, contacts and staff", href: "/wearhouse" },
        { label: "Invite a user", description: "Give a teammate admin access", href: "/users" },
        { label: "Configure roles", description: "Control permissions per role", href: "/roles" },
    ];

    return (
        <Container fluid className="p-0">
            <Row className="g-0">
                <Col md={2} lg={2} className="p-0">
                    <Sidebar />
                </Col>

                <Col md={10} lg={10} className="p-0">
                    <div className="user-roles-content">
                        <div className="page-header">
                            <div className="page-header-content">
                                <h1>Welcome back{userName ? `, ${userName}` : ""}</h1>
                                <p>Here&apos;s an overview of your store today.</p>
                            </div>

                            <Link href="/product/createproduct" className="Common_add_button dashboard-header-btn">
                                <FiPlus size={16} />
                                New Product
                            </Link>
                        </div>

                        <section className="dashboard-ecommerce" aria-labelledby="dashboard-ecommerce-title">
                            <div className="dashboard-ecommerce-header">
                                <div>
                                    <span className="dashboard-eyebrow">STORE PERFORMANCE</span>
                                    <h2 id="dashboard-ecommerce-title">Ecommerce summary</h2>
                                    <p>Store sales, orders, customers, and fulfilment at a glance.</p>
                                </div>
                                <span className="dashboard-date-chip"><FiTrendingUp /> Last 7 days</span>
                                <button
                                    type="button"
                                    className="dashboard-refresh-btn"
                                    onClick={() => {
                                        if (!token) return;
                                        setSummaryError("");
                                        setSummaryLoading(true);
                                        setSummaryRefresh((value) => value + 1);
                                    }}
                                    disabled={!token || isSummaryLoading}
                                >
                                    <FiRefreshCw className={isSummaryLoading ? "is-spinning" : undefined} />
                                    Refresh
                                </button>
                            </div>
                            {summaryError && <p className="dashboard-summary-error" role="alert">{summaryError}</p>}
                            <div className="dashboard-primary-metrics">
                                {primaryMetrics.map((metric) => {
                                    const card = (
                                        <>
                                            <span className={`dashboard-metric-icon is-${metric.tone}`}>{metric.icon}</span>
                                            <div className="dashboard-metric-copy">
                                                <span>{metric.label}</span>
                                                <strong>{metric.value}</strong>
                                                <small>{metric.hint}</small>
                                            </div>
                                        </>
                                    );
                                    return metric.href ? (
                                        <Link key={metric.label} href={metric.href} className="dashboard-primary-metric">
                                            {card}
                                        </Link>
                                    ) : (
                                        <div key={metric.label} className="dashboard-primary-metric">
                                            {card}
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="dashboard-secondary-metrics">
                                {secondaryMetrics.map((metric) => (
                                    <Link key={metric.label} href={metric.href} className="dashboard-secondary-metric">
                                        <span>{metric.icon}</span>
                                        <span>{metric.label}</span>
                                        <strong>{metric.value}</strong>
                                    </Link>
                                ))}
                            </div>

                            <div className="dashboard-chart-grid">
                                <section className="app-card dashboard-chart-card" aria-labelledby="dashboard-sales-title">
                                    <div className="dashboard-chart-header">
                                        <div>
                                            <h3 id="dashboard-sales-title">Sales overview</h3>
                                            <p>Paid revenue by day</p>
                                        </div>
                                        <label className="dashboard-chart-currency">
                                            <span className="visually-hidden">Chart currency</span>
                                            <select
                                                value={activeCurrency}
                                                onChange={(event) => setChartCurrency(event.target.value)}
                                                aria-label="Chart currency"
                                            >
                                                {(currencies.length ? currencies : ["AED"]).map((currency) => (
                                                    <option key={currency} value={currency}>{currency}</option>
                                                ))}
                                            </select>
                                        </label>
                                    </div>
                                    <div className="dashboard-chart-total">
                                        <strong>{new Intl.NumberFormat("en-AE", {
                                            style: "currency",
                                            currency: activeCurrency,
                                            maximumFractionDigits: 0,
                                        }).format(salesValues.reduce((sum, value) => sum + value, 0))}</strong>
                                        <span>in the last 7 days</span>
                                    </div>
                                    <div className="dashboard-sales-chart">
                                        <svg
                                            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                                            role="img"
                                            aria-label={`Paid revenue for the last seven days in ${activeCurrency}`}
                                            preserveAspectRatio="none"
                                        >
                                            <defs>
                                                <linearGradient id="dashboard-sales-fill" x1="0" x2="0" y1="0" y2="1">
                                                    <stop offset="0%" stopColor="#d7aa47" stopOpacity=".28" />
                                                    <stop offset="100%" stopColor="#d7aa47" stopOpacity="0" />
                                                </linearGradient>
                                            </defs>
                                            {[0, 1, 2, 3].map((step) => {
                                                const y = chartTop + (plotHeight / 3) * step;
                                                const value = maxSales * (1 - step / 3);
                                                return (
                                                    <g key={step}>
                                                        <line x1={chartLeft} x2={chartWidth - chartRight} y1={y} y2={y} className="dashboard-chart-gridline" />
                                                        <text x={chartLeft - 10} y={y + 4} textAnchor="end" className="dashboard-chart-axis-label">
                                                            {new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(value)}
                                                        </text>
                                                    </g>
                                                );
                                            })}
                                            {salesArea && <path d={salesArea} fill="url(#dashboard-sales-fill)" />}
                                            {salesLine && <path d={salesLine} className="dashboard-sales-line" />}
                                            {chartPoints.map((point) => (
                                                <g key={point.date}>
                                                    <circle cx={point.x} cy={point.y} r="4.5" className="dashboard-sales-point">
                                                        <title>{`${point.date}: ${new Intl.NumberFormat("en-AE", {
                                                            style: "currency",
                                                            currency: activeCurrency,
                                                        }).format(point.value)}`}</title>
                                                    </circle>
                                                    <text x={point.x} y={chartHeight - 8} textAnchor="middle" className="dashboard-chart-axis-label">
                                                        {new Date(`${point.date}T00:00:00Z`).toLocaleDateString("en", { weekday: "short", timeZone: "UTC" })}
                                                    </text>
                                                </g>
                                            ))}
                                        </svg>
                                        {!isSummaryLoading && maxSales === 0 && (
                                            <div className="dashboard-chart-empty">
                                                <span><FiDollarSign /></span>
                                                <strong>No paid sales this week</strong>
                                                <small>Revenue trends will appear here as orders are paid.</small>
                                            </div>
                                        )}
                                    </div>
                                    <div className="dashboard-sales-footnote">
                                        <span><i /> Daily paid revenue</span>
                                        <span>{salesDays.reduce((sum, day) => sum + day.orders, 0)} orders placed</span>
                                    </div>
                                </section>

                                <section className="app-card dashboard-chart-card dashboard-status-card" aria-labelledby="dashboard-status-title">
                                    <div className="dashboard-chart-header">
                                        <div>
                                            <h3 id="dashboard-status-title">Order health</h3>
                                            <p>Live order status breakdown</p>
                                        </div>
                                        <Link href="/orders" className="dashboard-orders-link">View orders <FiArrowRight /></Link>
                                    </div>
                                    <div className="dashboard-status-content">
                                        <div className="dashboard-status-donut" style={{ background: statusGradient }}>
                                            <div>
                                                <strong>{statusTotal}</strong>
                                                <span>Total orders</span>
                                            </div>
                                        </div>
                                        <div className="dashboard-status-legend">
                                            {statusEntries.length > 0 ? statusEntries.map(([status, count], index) => (
                                                <div key={status}>
                                                    <span>
                                                        <i className={`is-color-${index % 7}`} />
                                                        {status.replaceAll("_", " ")}
                                                    </span>
                                                    <strong>{count}</strong>
                                                </div>
                                            )) : (
                                                <p className="dashboard-orders-empty">Order status data will appear here.</p>
                                            )}
                                        </div>
                                    </div>
                                    <div className="dashboard-status-footer">
                                        <span><i className="is-healthy" /> {ecommerceStats?.awaitingFulfilment ?? 0} ready for fulfilment</span>
                                        <span><i className="is-warning" /> {ecommerceStats?.stockShortfall ?? 0} stock alerts</span>
                                    </div>
                                </section>
                            </div>

                            <div className="app-card dashboard-recent-orders">
                                <div className="app-card-header">
                                    <div>
                                        <span className="dashboard-eyebrow">LATEST ACTIVITY</span>
                                        <h3>Recent orders</h3>
                                        <p>Latest customer purchases.</p>
                                    </div>
                                    <Link href="/orders" className="dashboard-orders-link">All orders <FiArrowRight /></Link>
                                </div>
                                <div className="dashboard-recent-orders-list">
                                    {!isSummaryLoading && !summaryError && summary?.recentOrders.length === 0 && (
                                        <p className="dashboard-orders-empty">No store orders yet.</p>
                                    )}
                                    {summary?.recentOrders.map((order) => (
                                        <Link key={order._id} href="/orders" className="dashboard-recent-order">
                                            <span>
                                                <strong>#{order.orderNumber}</strong>
                                                <small>{order.customerName}</small>
                                            </span>
                                            <span>
                                                <strong>{new Intl.NumberFormat("en-AE", {
                                                    style: "currency",
                                                    currency: order.currency,
                                                }).format(order.grandTotal)}</strong>
                                                <small>{order.orderStatus.replaceAll("_", " ")} · {order.paymentStatus}</small>
                                            </span>
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        </section>

                        <div className="app-stats">
                            {resourceStats.map((stat) => (
                                <Link key={stat.label} href={stat.href} className="app-stat-card">
                                    <span className="app-icon-tile">{stat.icon}</span>
                                    <div>
                                        <span>{stat.label}</span>
                                        <strong>{stat.value}</strong>
                                    </div>
                                </Link>
                            ))}
                        </div>

                        <div className="dashboard-grid">
                            <div className="app-card">
                                <div className="app-card-header">
                                    <div>
                                        <h3>Quick actions</h3>
                                        <p>Jump straight to common tasks.</p>
                                    </div>
                                </div>
                                <div className="app-card-body dashboard-actions">
                                    {quickActions.map((action) => (
                                        <Link key={action.href} href={action.href} className="dashboard-action">
                                            <span>
                                                <strong>{action.label}</strong>
                                                <small>{action.description}</small>
                                            </span>
                                            <FiArrowRight aria-hidden="true" />
                                        </Link>
                                    ))}
                                </div>
                            </div>

                            <div className="app-card">
                                <div className="app-card-header">
                                    <div>
                                        <h3>Catalog</h3>
                                        <p>How your products are organized.</p>
                                    </div>
                                </div>
                                <div className="app-card-body dashboard-catalog">
                                    {catalog.map((item) => (
                                        <Link key={item.label} href={item.href} className="dashboard-catalog-item">
                                            <span className="app-icon-tile">{item.icon}</span>
                                            <span className="dashboard-catalog-label">{item.label}</span>
                                            <strong>{item.value}</strong>
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </Col>
            </Row>
        </Container>
    );
};

export default Dashboard;