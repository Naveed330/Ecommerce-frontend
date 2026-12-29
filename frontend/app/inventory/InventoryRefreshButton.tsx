"use client";

import React from "react";
import { FiRefreshCw } from "react-icons/fi";
import CommonButton from "@/components/commonButton/CommonButton";

const InventoryRefreshButton = ({
    onClick,
    loading,
}: {
    onClick: () => void;
    loading: boolean;
}) => (
    <CommonButton
        type="button"
        className="Common_add_button"
        onClick={onClick}
        disabled={loading}
        leftIcon={<FiRefreshCw size={15} className={loading ? "inventory-spin" : undefined} />}
    >
        {loading ? "Refreshing..." : "Refresh"}
    </CommonButton>
);

export default InventoryRefreshButton;
