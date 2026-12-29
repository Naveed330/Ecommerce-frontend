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

export interface Permission {
    _id: string;
    name: string;
    action: string;
    module: string;
    submodule: string;
}

interface PermissionState {
    permissions: Permission[];
    isLoading: boolean;
    error: string | null;
}

const initialState: PermissionState = {
    permissions: [],
    isLoading: false,
    error: null,
};

// ====================
// Get Permission API
// ====================

export const getPermissions = createAsyncThunk<
    Permission[],
    void,
    { state: RootState; rejectValue: string }
>(
    "permissions/getPermissions",
    async (_, { getState, rejectWithValue }) => {
        try {
            const state = getState();

            // Get token from Redux auth state
            const token = state.auth.user?.token;

            if (!token) {
                return rejectWithValue("Authentication token not found");
            }

            const response = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/permissions`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            return response.data.permissions ?? response.data;

        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message ||
                "Failed to fetch permissions"
            );
        }
    }
);

// ====================
// Permission Slice
// ====================

const permissionSlice = createSlice({
    name: "permissions",
    initialState,
    reducers: {
        clearPermissionsError   : (state) => {
            state.error = null;
        },
    },

    extraReducers: (builder) => {
        builder
            .addCase(getPermissions.pending, (state) => {
                state.isLoading = true;
                state.error = null;
            })

            .addCase(
                getPermissions.fulfilled,
                (state, action: PayloadAction<Permission[]>) => {
                    state.isLoading = false;
                    state.permissions = action.payload;
                }
            )

            .addCase(getPermissions.rejected, (state, action) => {
                state.isLoading = false;
                state.error =
                    action.payload || "Failed to fetch permissions";
            });
    },
});

export const { clearPermissionsError } = permissionSlice.actions;

export default permissionSlice.reducer;