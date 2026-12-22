"use client";

import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";

import type { RootState } from "../redux/store";
import type { InventoryRecord } from "../redux/slices/inventorySlice";
import { requestInventory } from "./inventoryApi";

interface InventoryListResponse {
    [key: string]: unknown;
}

const useInventoryResource = (path: string, collection: string) => {
    const token = useSelector((state: RootState) => state.auth.user?.token);
    const [items, setItems] = useState<InventoryRecord[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const refresh = useCallback(async () => {
        if (!token) {
            setError("Authentication token not found");
            return;
        }

        setIsLoading(true);
        setError(null);
        try {
            const response = await requestInventory<InventoryListResponse>(token, path);
            const records = response[collection];
            if (!Array.isArray(records)) {
                throw new Error(`Invalid inventory response: expected ${collection}`);
            }
            setItems(records as InventoryRecord[]);
        } catch (requestError: unknown) {
            setError(requestError instanceof Error ? requestError.message : "Failed to fetch inventory records");
        } finally {
            setIsLoading(false);
        }
    }, [collection, path, token]);

    useEffect(() => {
        // Fetching from this effect is intentional; refresh manages the local loading and error state.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (token) void refresh();
    }, [refresh, token]);

    return { items, isLoading, error, refresh };
};

export default useInventoryResource;
