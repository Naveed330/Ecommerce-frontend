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

export interface AttributeOptionItem {
    _id?: string;
    id?: string;
    label?: string;
    name?: string;
    value?: string;
}

export interface Attributes {
    _id: string;
    id?: string;
    name: string;
    description?: string;
    type?: string;
    unit?: string;
    options?: (AttributeOptionItem | string)[];
    isVariantAttribute?: boolean;
    isFilterable?: boolean;
    isRequired?: boolean;
    status?: "ACTIVE" | "INACTIVE" | "DELETED";
}

interface AttributeState {
    attribute: Attributes[];
    isLoading: boolean;
    error: string | null;
}

const initialState: AttributeState = {
    attribute: [],
    isLoading: false,
    error: null,
};

// ====================
// Get Roles API
// ====================

export const getAttributes = createAsyncThunk<
    Attributes[],
    void,
    { state: RootState; rejectValue: string }
>(
    "attribute/getAttributes",
    async (_, { getState, rejectWithValue }) => {
        try {
            const state = getState();

            // Get token from Redux auth state
            const token = state.auth.user?.token;

            if (!token) {
                return rejectWithValue("Authentication token not found");
            }

            const response = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/product-attributes`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            // API responds with { attributes: [...] }; store a plain array.
            const data = response.data;
            const list = data?.attributes ?? data?.attribute ?? data;

            return Array.isArray(list) ? list : [];

        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message ||
                "Failed to fetch attribute"
            );
        }
    }
);

// ====================
// Attributes Slice
// ====================

const AttributeSlice = createSlice({
    name: "attribute",
    initialState,
    reducers: {
        clearRolesError: (state) => {
            state.error = null;
        },
    },

    extraReducers: (builder) => {
        builder
            .addCase(getAttributes.pending, (state) => {
                state.isLoading = true;
                state.error = null;
            })

            .addCase(
                getAttributes.fulfilled,
                (state, action: PayloadAction<Attributes[]>) => {
                    state.isLoading = false;
                    state.attribute = action.payload;
                }
            )

            .addCase(getAttributes.rejected, (state, action) => {
                state.isLoading = false;
                state.error =
                    action.payload || "Failed to fetch attribute";
            });
    },
});

export const { clearRolesError } = AttributeSlice.actions;

export default AttributeSlice.reducer;