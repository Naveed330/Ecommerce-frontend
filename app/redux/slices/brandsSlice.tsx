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

export interface Brands {
    _id: string;
    name: string;
    slug?: string;
    description?: string;
    logoUrl?: string | null;
    website?: string;
    status?: string;
    sortOrder?: number;
    deletedAt?: string | null;
    createdAt?: string;
    updatedAt?: string;
}

interface BrandsState {
    brands: Brands[];
    isLoading: boolean;
    error: string | null;
}

const initialState: BrandsState = {
    brands: [],
    isLoading: false,
    error: null,
};

// ====================
// Get Roles API
// ====================

export const getbrands = createAsyncThunk<
    Brands[],
    void,
    { state: RootState; rejectValue: string }
>(
    "brands/getbrands",
    async (_, { getState, rejectWithValue }) => {
        try {
            const state = getState();

            // Get token from Redux auth state
            const token = state.auth.user?.token;

            if (!token) {
                return rejectWithValue("Authentication token not found");
            }

            const response = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/brands`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            return response.data.brands ?? response.data;

        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message ||
                "Failed to fetch brands"
            );
        }
    }
);

// ====================
// Brands Slice
// ====================

const brandsSlice = createSlice({
    name: "brands",
    initialState,
    reducers: {
        clearRolesError: (state) => {
            state.error = null;
        },
    },

    extraReducers: (builder) => {
        builder
            .addCase(getbrands.pending, (state) => {
                state.isLoading = true;
                state.error = null;
            })

            .addCase(
                getbrands.fulfilled,
                (state, action: PayloadAction<Brands[]>) => {
                    state.isLoading = false;
                    state.brands = action.payload;
                }
            )

            .addCase(getbrands.rejected, (state, action) => {
                state.isLoading = false;
                state.error =
                    action.payload || "Failed to fetch brands";
            });
    },
});

export const { clearRolesError } = brandsSlice.actions;

export default brandsSlice.reducer;