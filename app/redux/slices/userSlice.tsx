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

export interface UserRole {
    _id: string;
    name: string;
    permissions?: string[];
}

export interface User {
    _id: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    avatarUrl?: string | null;
    status?: string;
    role?: UserRole | null;
    lastLoginAt?: string | null;
    createdAt?: string;
    updatedAt?: string;
}

interface UserState {
    users: User[];
    isLoading: boolean;
    error: string | null;
}

const initialState: UserState = {
    users: [],
    isLoading: false,
    error: null,
};

// ====================
// Get Roles API
// ====================

export const getUsers = createAsyncThunk<
    User[],
    void,
    { state: RootState; rejectValue: string }
>(
    "users/getUsers",
    async (_, { getState, rejectWithValue }) => {
        try {
            const state = getState();

            // Get token from Redux auth state
            const token = state.auth.user?.token;

            if (!token) {
                return rejectWithValue("Authentication token not found");
            }

            const response = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/users`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            return response.data.users ?? response.data;

        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message ||
                "Failed to fetch users"
            );
        }
    }
);

// ====================
// User Slice
// ====================

const userSlice = createSlice({
    name: "users",
    initialState,
    reducers: {
        clearUsersError: (state) => {
            state.error = null;
        },
    },

    extraReducers: (builder) => {
        builder
            .addCase(getUsers.pending, (state) => {
                state.isLoading = true;
                state.error = null;
            })

            .addCase(
                getUsers.fulfilled,
                (state, action: PayloadAction<User[]>) => {
                    state.isLoading = false;
                    state.users = action.payload;
                }
            )

            .addCase(getUsers.rejected, (state, action) => {
                state.isLoading = false;
                state.error =
                    action.payload || "Failed to fetch users";
            });
    },
});

export const { clearUsersError } = userSlice.actions;

export default userSlice.reducer;