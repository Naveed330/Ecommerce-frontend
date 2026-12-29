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

export interface Role {
    _id: string;
    name: string;
    permissions?: string[];
}

interface RoleState {
    roles: Role[];
    isLoading: boolean;
    error: string | null;
}

const initialState: RoleState = {
    roles: [],
    isLoading: false,
    error: null,
};

// ====================
// Get Roles API
// ====================

export const getRoles = createAsyncThunk<
    Role[],
    void,
    { state: RootState; rejectValue: string }
>(
    "roles/getRoles",
    async (_, { getState, rejectWithValue }) => {
        try {
            const state = getState();

            // Get token from Redux auth state
            const token = state.auth.user?.token;

            if (!token) {
                return rejectWithValue("Authentication token not found");
            }

            const response = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/roles`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            return response.data.roles ?? response.data;

        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message ||
                "Failed to fetch roles"
            );
        }
    }
);

// ====================
// Role Slice
// ====================

const roleSlice = createSlice({
    name: "roles",
    initialState,
    reducers: {
        clearRolesError: (state) => {
            state.error = null;
        },
    },

    extraReducers: (builder) => {
        builder
            .addCase(getRoles.pending, (state) => {
                state.isLoading = true;
                state.error = null;
            })

            .addCase(
                getRoles.fulfilled,
                (state, action: PayloadAction<Role[]>) => {
                    state.isLoading = false;
                    state.roles = action.payload;
                }
            )

            .addCase(getRoles.rejected, (state, action) => {
                state.isLoading = false;
                state.error =
                    action.payload || "Failed to fetch roles";
            });
    },
});

export const { clearRolesError } = roleSlice.actions;

export default roleSlice.reducer;