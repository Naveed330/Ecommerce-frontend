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

export interface Category {
    _id: string;
    name: string;
    slug: string;
    description?: string;
    imageUrl?: string | null;
    status: "ACTIVE" | "INACTIVE" | "DELETED";
    parent?: string | { _id: string; name: string; slug: string } | null;
    sortOrder?: number;
}

interface CategoriesResponse {
    count: number;
    categories: Category[];
}

interface CategoryState {
    category: CategoriesResponse;
    isLoading: boolean;
    error: string | null;
}

const initialState: CategoryState = {
    category: { count: 0, categories: [] },
    isLoading: false,
    error: null,
};

// ====================
// Get Roles API
// ====================

export const getCategories = createAsyncThunk<
    CategoriesResponse,
    void,
    { state: RootState; rejectValue: string }
>(
    "category/getCategories",
    async (_, { getState, rejectWithValue }) => {
        try {
            const state = getState();

            // Get token from Redux auth state
            const token = state.auth.user?.token;

            if (!token) {
                return rejectWithValue("Authentication token not found");
            }

            const response = await axios.get<CategoriesResponse>(`${process.env.NEXT_PUBLIC_API_URL}/categories`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            return response.data;

        } catch (error) {
            return rejectWithValue(
                (axios.isAxiosError<{ message?: string }>(error) && error.response?.data?.message) ||
                "Failed to fetch category"
            );
        }
    }
);

// ====================
// Category Slice
// ====================

const categorySlice = createSlice({
    name: "category",
    initialState,
    reducers: {
        clearRolesError: (state) => {
            state.error = null;
        },
        categoryUpdated: (state, action: PayloadAction<Category>) => {
            const categories = state.category.categories;
            const index = categories.findIndex((category) => category._id === action.payload._id);
            if (index !== -1) {
                categories[index] = action.payload;
                categories.sort((a, b) =>
                    (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name)
                );
            }
        },
    },

    extraReducers: (builder) => {
        builder
            .addCase(getCategories.pending, (state) => {
                state.isLoading = true;
                state.error = null;
            })

            .addCase(
                getCategories.fulfilled,
                (state, action: PayloadAction<CategoriesResponse>) => {
                    state.isLoading = false;
                    state.category = action.payload;
                }
            )

            .addCase(getCategories.rejected, (state, action) => {
                state.isLoading = false;
                state.error =
                    action.payload || "Failed to fetch category";
            });
    },
});

export const { clearRolesError, categoryUpdated } = categorySlice.actions;

export default categorySlice.reducer;