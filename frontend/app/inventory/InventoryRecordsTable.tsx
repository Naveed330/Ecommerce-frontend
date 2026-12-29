"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Spinner, Table } from "react-bootstrap";
import Select from "react-select";
import { useDispatch, useSelector } from "react-redux";
import { FiAlertCircle, FiSearch, FiX } from "react-icons/fi";

import CommonButton from "@/components/commonButton/CommonButton";
import type { InventoryRecord } from "../redux/slices/inventorySlice";
import type { AppDispatch, RootState } from "../redux/store";
import { getwearhouse } from "../redux/slices/wearhouseSlice";
import { getproducts } from "../redux/slices/productSlice";
import {
    getProductId,
    getVariantInfo,
    getWarehouseId,
    getWarehouseInfo,
    rowKey,
    searchText,
} from "./inventoryFormat";

export interface InventoryColumn {
    key: string;
    header: string;
    align?: "start" | "end";
    render: (row: InventoryRecord) => React.ReactNode;
}

interface FilterOption {
    value: string;
    label: string;
    /** Lower-cased name, used to match records that only carry a name and no id. */
    name: string;
}

interface InventoryRecordsTableProps {
    rows: InventoryRecord[];
    columns: InventoryColumn[];
    isLoading: boolean;
    error: string | null;
    onRetry: () => void;
    searchPlaceholder: string;
    emptyText: string;
    /** Optional extra filter (e.g. by status/type) applied before the search box. */
    filter?: (row: InventoryRecord) => boolean;
    toolbarExtra?: React.ReactNode;
    /** Called by "Clear filters" so pages can reset their own extra filter too. */
    onClearExtraFilter?: () => void;
    hasExtraFilter?: boolean;
}

const addOption = (options: Map<string, FilterOption>, id: string, name: string, suffix = "") => {
    const cleanName = name && name !== "-" ? name : "";
    if (!id && !cleanName) return;

    const value = id || `name:${cleanName.toLowerCase()}`;
    if (options.has(value)) return;

    // Skip a name-only option when the same name already exists with a real id.
    if (!id && Array.from(options.values()).some((option) => option.name === cleanName.toLowerCase())) return;

    options.set(value, {
        value,
        label: `${cleanName || "Unnamed"}${suffix}`,
        name: cleanName.toLowerCase(),
    });
};

const matchesOption = (option: FilterOption | null, id: string, name: string) => {
    if (!option) return true;
    if (id && !option.value.startsWith("name:")) return id === option.value;
    return name.toLowerCase() === option.name;
};

const InventoryRecordsTable = ({
    rows,
    columns,
    isLoading,
    error,
    onRetry,
    searchPlaceholder,
    emptyText,
    filter,
    toolbarExtra,
    onClearExtraFilter,
    hasExtraFilter = false,
}: InventoryRecordsTableProps) => {
    const dispatch = useDispatch<AppDispatch>();
    const token = useSelector((state: RootState) => state.auth.user?.token);
    const warehouseState = useSelector((state: RootState) => state.wearhouse.wearhouse);
    const productState = useSelector((state: RootState) => state.products.products);

    const [search, setSearch] = useState("");
    const [warehouseFilter, setWarehouseFilter] = useState<FilterOption | null>(null);
    const [productFilter, setProductFilter] = useState<FilterOption | null>(null);

    const warehouses = useMemo(
        () => (Array.isArray(warehouseState) ? warehouseState : []),
        [warehouseState]
    );
    const products = useMemo(
        () => (Array.isArray(productState) ? productState : []),
        [productState]
    );

    // Load the dropdown sources only if another page hasn't already.
    useEffect(() => {
        if (!token) return;
        if (warehouses.length === 0) dispatch(getwearhouse());
        if (products.length === 0) dispatch(getproducts());
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dispatch, token]);

    const warehouseOptions = useMemo(() => {
        const options = new Map<string, FilterOption>();
        warehouses.forEach((warehouse) =>
            addOption(options, warehouse._id, warehouse.name, warehouse.code ? ` (${warehouse.code})` : "")
        );
        rows.forEach((row) => addOption(options, getWarehouseId(row), getWarehouseInfo(row).name));
        return Array.from(options.values()).sort((a, b) => a.label.localeCompare(b.label));
    }, [warehouses, rows]);

    const productOptions = useMemo(() => {
        const options = new Map<string, FilterOption>();
        products.forEach((product) => addOption(options, product._id, product.name));
        rows.forEach((row) => addOption(options, getProductId(row), getVariantInfo(row).product));
        return Array.from(options.values()).sort((a, b) => a.label.localeCompare(b.label));
    }, [products, rows]);

    const visibleRows = useMemo(() => {
        const term = search.trim().toLowerCase();

        return rows.filter(
            (row) =>
                (!filter || filter(row)) &&
                matchesOption(warehouseFilter, getWarehouseId(row), getWarehouseInfo(row).name) &&
                matchesOption(productFilter, getProductId(row), getVariantInfo(row).product) &&
                (!term || searchText(row).includes(term))
        );
    }, [rows, search, filter, warehouseFilter, productFilter]);

    const hasActiveFilters = Boolean(search.trim() || warehouseFilter || productFilter || hasExtraFilter);

    const clearFilters = () => {
        setSearch("");
        setWarehouseFilter(null);
        setProductFilter(null);
        onClearExtraFilter?.();
    };

    const renderBody = () => {
        if (isLoading && rows.length === 0) {
            return (
                <tr>
                    <td colSpan={columns.length} className="app-table-empty">
                        <Spinner animation="border" size="sm" className="me-2" />
                    </td>
                </tr>
            );
        }

        if (error && rows.length === 0) {
            return (
                <tr>
                    <td colSpan={columns.length} className="app-table-empty">
                        <div className="inventory-table-error">
                            <FiAlertCircle size={20} />
                            <span>{error}</span>
                            <CommonButton type="button" className="inventory-retry-btn" onClick={onRetry}>
                                Retry
                            </CommonButton>
                        </div>
                    </td>
                </tr>
            );
        }

        if (visibleRows.length === 0) {
            return (
                <tr>
                    <td colSpan={columns.length} className="app-table-empty">
                        {rows.length > 0 ? "No records match your filters." : emptyText}
                    </td>
                </tr>
            );
        }

        return visibleRows.map((row, index) => (
            <tr key={rowKey(row, index)}>
                {columns.map((column) => (
                    <td key={column.key} className={column.align === "end" ? "text-center" : undefined}>
                        {column.render(row)}
                    </td>
                ))}
            </tr>
        ));
    };

    return (
        <div className="app-table-card">
            <div className="app-table-toolbar inventory-toolbar">
                <div className="inventory-filters">
                    <div className="inventory-search">
                        <FiSearch size={15} aria-hidden="true" />
                        <input
                            type="search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder={searchPlaceholder}
                            aria-label={searchPlaceholder}
                        />
                    </div>

                    <Select<FilterOption>
                        inputId="inventory-warehouse-filter"
                        aria-label="Filter by warehouse"
                        options={warehouseOptions}
                        value={warehouseFilter}
                        onChange={(option) => setWarehouseFilter(option)}
                        placeholder="All warehouses"
                        isClearable
                        className="inventory-select"
                        classNamePrefix="inventory-select"
                        noOptionsMessage={() => "No warehouses"}
                    />

                    <Select<FilterOption>
                        inputId="inventory-product-filter"
                        aria-label="Filter by product"
                        options={productOptions}
                        value={productFilter}
                        onChange={(option) => setProductFilter(option)}
                        placeholder="All products"
                        isClearable
                        className="inventory-select"
                        classNamePrefix="inventory-select"
                        noOptionsMessage={() => "No products"}
                    />

                    {toolbarExtra}
                </div>

                <div className="inventory-toolbar-right">
                    {hasActiveFilters && (
                        <button type="button" className="inventory-clear-btn" onClick={clearFilters}>
                            <FiX size={14} /> Clear filters
                        </button>
                    )}
                    <span>
                        Showing <strong>{visibleRows.length}</strong> of <strong>{rows.length}</strong>
                    </span>
                    {isLoading && rows.length > 0 && (
                        <Spinner animation="border" size="sm" aria-label="Refreshing" />
                    )}
                </div>
            </div>

            <div className="table-responsive">
                <Table hover className="app-table align-middle mb-0">
                    <thead>
                        <tr>
                            {columns.map((column) => (
                                <th key={column.key} className={column.align === "end" ? "text-center" : undefined}>
                                    {column.header}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>{renderBody()}</tbody>
                </Table>
            </div>
        </div>
    );
};

export default InventoryRecordsTable;