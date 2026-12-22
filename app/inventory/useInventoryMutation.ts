"use client";

import { useCallback, useState } from "react";
import { useSelector } from "react-redux";

import type { RootState } from "../redux/store";
import { requestInventory } from "./inventoryApi";

const useInventoryMutation = () => {
    const token = useSelector((state: RootState) => state.auth.user?.token);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const mutate = useCallback(
        async (path: string, method: "POST" | "PUT" | "PATCH" = "POST", data?: unknown) => {
            if (!token) {
                const message = "Authentication token not found";
                setError(message);
                throw new Error(message);
            }

            setIsSubmitting(true);
            setError(null);
            try {
                return await requestInventory<unknown>(token, path, method, data);
            } catch (requestError: unknown) {
                const message = requestError instanceof Error ? requestError.message : "Inventory action failed";
                setError(message);
                throw requestError;
            } finally {
                setIsSubmitting(false);
            }
        },
        [token]
    );

    return { mutate, isSubmitting, error, clearError: () => setError(null) };
};

export default useInventoryMutation;
