/* eslint-disable @typescript-eslint/no-explicit-any */
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import axios from "axios";
import type { RootState } from "../store";

// ====================
// Types
// ====================

// Record shapes come straight from the API and vary by endpoint, so rows stay loosely typed.
export type InventoryRecord = Record<string, any>;

export type InventoryListKey = "balances" | "transactions" | "reservations";

interface InventoryListState {
    items: InventoryRecord[];
    isLoading: boolean;
    error: string | null;
    lastFetched: number | null;
}

type InventoryState = Record<InventoryListKey, InventoryListState>;

const emptyList = (): InventoryListState => ({
    items: [],
    isLoading: false,
    error: null,
    lastFetched: null,
});

const initialState: InventoryState = {
    balances: emptyList(),
    transactions: emptyList(),
    reservations: emptyList(),
};

// Accepts a bare array or common wrappers such as { balances: [...] } / { data: [...] }.
const extractList = (data: any, key: InventoryListKey): InventoryRecord[] => {
    const candidates = [
        data,
        data?.[key],
        data?.data,
        data?.data?.[key],
        data?.items,
        data?.results,
        data?.docs,
    ];

    return candidates.find(Array.isArray) ?? [];
};

const createInventoryThunk = (key: InventoryListKey) =>
    createAsyncThunk<
        InventoryRecord[],
        void,
        { state: RootState; rejectValue: string }
    >(`inventory/get${key.charAt(0).toUpperCase()}${key.slice(1)}`, async (_, { getState, rejectWithValue }) => {
        const token = getState().auth.user?.token;

        if (!token) {
            return rejectWithValue("Authentication token not found");
        }

        try {
            const response = await axios.get(
                `${process.env.NEXT_PUBLIC_API_URL}/inventory/${key}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );

            return extractList(response.data, key);
        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message || `Failed to fetch inventory ${key}`
            );
        }
    });

// GET /api/inventory/balances
export const getInventoryBalances = createInventoryThunk("balances");
// GET /api/inventory/transactions
export const getInventoryTransactions = createInventoryThunk("transactions");
// GET /api/inventory/reservations
export const getInventoryReservations = createInventoryThunk("reservations");

const thunks = {
    balances: getInventoryBalances,
    transactions: getInventoryTransactions,
    reservations: getInventoryReservations,
} as const;

// ====================
// Slice
// ====================

const inventorySlice = createSlice({
    name: "inventory",
    initialState,
    reducers: {
        clearInventory: () => initialState,
    },
    extraReducers: (builder) => {
        (Object.keys(thunks) as InventoryListKey[]).forEach((key) => {
            const thunk = thunks[key];

            builder
                .addCase(thunk.pending, (state) => {
                    state[key].isLoading = true;
                    state[key].error = null;
                })
                .addCase(thunk.fulfilled, (state, action) => {
                    state[key].isLoading = false;
                    state[key].items = action.payload;
                    state[key].lastFetched = Date.now();
                })
                .addCase(thunk.rejected, (state, action) => {
                    state[key].isLoading = false;
                    state[key].error = action.payload || `Failed to fetch inventory ${key}`;
                });
        });
    },
});

export const { clearInventory } = inventorySlice.actions;

export default inventorySlice.reducer;
