/* eslint-disable @typescript-eslint/no-explicit-any */

import {
    createAsyncThunk,
    createSlice,
    PayloadAction,
} from "@reduxjs/toolkit";
import axios from "axios";
import type { RootState } from "../store";

// ====================
// Types
// ====================

export interface WearhouseAddress {
    addressLine1?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    country?: string;
    postalCode?: string;
}

export interface Wearhouse {
    _id: string;
    name: string;
    code?: string;
    phone?: string;
    status?: string;
    address?: WearhouseAddress;
    imageUrl?: string | null;
    coverImageUrl?: string | null;
    createdAt?: string;
    updatedAt?: string;
}

interface WearhouseState {
    wearhouse: Wearhouse[];
    isLoading: boolean;
    error: string | null;
}

const initialState: WearhouseState = {
    wearhouse: [],
    isLoading: false,
    error: null,
};

// ====================
// Get Warehouses API
// ====================

export const getwearhouse = createAsyncThunk<
    Wearhouse[],
    void,
    {
        state: RootState;
        rejectValue: string;
    }
>(
    "wearhouse/getwearhouse",
    async (_, { getState, rejectWithValue }) => {
        try {
            const state = getState();
            const token = state.auth.user?.token;

            if (!token) {
                return rejectWithValue("Authentication token not found");
            }

            const response = await axios.get(
                `${process.env.NEXT_PUBLIC_API_URL}/warehouses`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            // API responds with { warehouses: [...], count }; store a plain array so the add/update/delete reducers work.
            const data = response.data;
            const list = data?.warehouses ?? data?.wearhouse ?? data;

            return Array.isArray(list) ? list : [];
        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message ||
                "Failed to fetch warehouses"
            );
        }
    }
);

// ====================
// Slice
// ====================

const wearhouseSlice = createSlice({
    name: "wearhouse",
    initialState,

    reducers: {
        // Add warehouse
        addWarehouse: (
            state,
            action: PayloadAction<Wearhouse>
        ) => {
            if (!Array.isArray(state.wearhouse)) {
                state.wearhouse = [];
            }

            state.wearhouse.unshift(action.payload);
        },
        // Update warehouse
        updateWarehouse: (
            state,
            action: PayloadAction<Wearhouse>
        ) => {
            const index = state.wearhouse.findIndex(
                (warehouse) =>
                    warehouse._id === action.payload._id
            );

            if (index !== -1) {
                state.wearhouse[index] = {
                    ...state.wearhouse[index],
                    ...action.payload,
                };
            }
        },

        // Delete warehouse
        deleteWarehouse: (
            state,
            action: PayloadAction<string>
        ) => {
            state.wearhouse = state.wearhouse.filter(
                (warehouse) =>
                    warehouse._id !== action.payload
            );
        },

        // Clear error
        clearWarehouseError: (state) => {
            state.error = null;
        },

        // Clear all warehouses
        clearWarehouses: (state) => {
            state.wearhouse = [];
        },
    },

    // ====================
    // Async Reducers
    // ====================

    extraReducers: (builder) => {
        builder
            .addCase(getwearhouse.pending, (state) => {
                state.isLoading = true;
                state.error = null;
            })

            .addCase(
                getwearhouse.fulfilled,
                (
                    state,
                    action: PayloadAction<Wearhouse[]>
                ) => {
                    state.isLoading = false;
                    state.wearhouse = action.payload;
                    state.error = null;
                }
            )

            .addCase(getwearhouse.rejected, (state, action) => {
                state.isLoading = false;
                state.error =
                    action.payload ||
                    "Failed to fetch warehouses";
            });
    },
});

// ====================
// Actions
// ====================

export const {
    addWarehouse,
    updateWarehouse,
    deleteWarehouse,
    clearWarehouseError,
    clearWarehouses,
} = wearhouseSlice.actions;

export default wearhouseSlice.reducer;