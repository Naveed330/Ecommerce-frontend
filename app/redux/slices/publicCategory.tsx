'use client';
import {
    createAsyncThunk,
    createSlice,
} from "@reduxjs/toolkit";
import axios from "axios";
import type { RootState } from "../store";

// ====================
// Types
// ====================

export interface PublicCategoryOption {
    _id?: string;
    id?: string;
    label?: string;
    name?: string;
    value?: string;
}

export interface PublicCategories {
    _id: string;
    id?: string;
    name: string;
    slug?: string;
    imageUrl?: string | null;
    status?: string;
    description?: string;
    type?: string;
    unit?: string;
    options?: (PublicCategoryOption | string)[];
}

interface PublicCategoryState {
    publicategory: PublicCategories[];
    isLoading: boolean;
    error: string | null;
}

interface PublicCategoryApiResponse {
    attributes?: PublicCategories[];
    publicategory?: PublicCategories[];
    categories?: PublicCategories[];
    data?: PublicCategories[] | PublicCategoryApiResponse;
}

const initialState: PublicCategoryState = {
    publicategory: [],
    isLoading: false,
    error: null,
};

// ====================
// Helper
// ====================

const getErrorMessage = (error: unknown): string => {
    if (axios.isAxiosError<{ message?: string }>(error)) {
        return (
            error.response?.data?.message ||
            error.message ||
            "Failed to fetch public categories"
        );
    }

    if (error instanceof Error) {
        return error.message;
    }

    return "An unexpected error occurred";
};

const normalizeCategories = (
    response: unknown
): PublicCategories[] => {
    if (Array.isArray(response)) {
        return response as PublicCategories[];
    }

    if (!response || typeof response !== "object") {
        return [];
    }

    const data = response as PublicCategoryApiResponse;

    if (Array.isArray(data.attributes)) {
        return data.attributes;
    }

    if (Array.isArray(data.publicategory)) {
        return data.publicategory;
    }

    if (Array.isArray(data.categories)) {
        return data.categories;
    }

    if (Array.isArray(data.data)) {
        return data.data;
    }

    if (data.data && typeof data.data === "object") {
        return normalizeCategories(data.data);
    }

    return [];
};

// ====================
// Get Public Categories API
// ====================

export const getPublicCategory = createAsyncThunk<
    PublicCategories[],
    void,
    {
        state: RootState;
        rejectValue: string;
    }
>(
    "publicategory/getPublicCategory",
    async (_, { getState, rejectWithValue, signal }) => {
        try {
            // Public endpoint: storefront visitors aren't signed in, so the admin token is optional.
            const token = getState().auth.user?.token;

            const baseUrl = process.env.NEXT_PUBLIC_API_URL;

            if (!baseUrl) {
                return rejectWithValue(
                    "API base URL is not configured"
                );
            }

            const response = await axios.get<unknown>(
                `${baseUrl.replace(/\/+$/, "")}/categories/public`,
                {
                    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
                    signal,
                }
            );

            return normalizeCategories(response.data);
        } catch (error: unknown) {
            return rejectWithValue(getErrorMessage(error));
        }
    }
);

// ====================
// Slice
// ====================

const publicCategorySlice = createSlice({
    name: "publicategory",
    initialState,
    reducers: {
        clearPublicCategoryError: (state) => {
            state.error = null;
        },

        resetPublicCategory: (state) => {
            state.publicategory = [];
            state.isLoading = false;
            state.error = null;
        },
    },

    extraReducers: (builder) => {
        builder
            .addCase(getPublicCategory.pending, (state) => {
                state.isLoading = true;
                state.error = null;
            })

            .addCase(getPublicCategory.fulfilled, (state, action) => {
                state.isLoading = false;
                state.publicategory = action.payload;
                state.error = null;
            })

            .addCase(getPublicCategory.rejected, (state, action) => {
                state.isLoading = false;
                state.error =
                    action.payload ??
                    (action.error.message || "Failed to fetch public categories");
            });
    },
});

export const {
    clearPublicCategoryError,
    resetPublicCategory,
} = publicCategorySlice.actions;

export default publicCategorySlice.reducer;
