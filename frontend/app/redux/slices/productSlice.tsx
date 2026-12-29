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

export interface Products {
    _id: string;
    name: string;
    slug?: string;
    description?: string;
    shortDescription?: string;
    deliveryType?: "NORMAL" | "EXPRESS";
    status?: string;
    isFeatured?: boolean;
    freeDelivery?: boolean;
    hasVariants?: boolean;
    brand?: { _id?: string; name?: string } | null;
    categories?: { _id?: string; name?: string }[];
    collections?: { _id: string; name?: string; key?: string }[];
    permissions?: string[];
}

interface BrandsState {
    products: Products[];
    isLoading: boolean;
    error: string | null;
}

const initialState: BrandsState = {
    products: [],
    isLoading: false,
    error: null,
};

// ====================
// Get Roles API
// ====================

export const getproducts = createAsyncThunk<
    Products[],
    void,
    { state: RootState; rejectValue: string }
>(
    "products/getproducts",
    async (_, { getState, rejectWithValue }) => {
        try {
            const state = getState();

            // Get token from Redux auth state
            const token = state.auth.user?.token;

            if (!token) {
                return rejectWithValue("Authentication token not found");
            }

            const response = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/products`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            return response.data.products ?? response.data;

        } catch (error: any) {
            return rejectWithValue(
                error.response?.data?.message ||
                "Failed to fetch products"
            );
        }
    }
);

// ====================
// Products Slice
// ====================

const productsSlice = createSlice({
    name: "products",
    initialState,
    reducers: {
        clearRolesError: (state) => {
            state.error = null;
        },

        updateProduct: (
            state,
            action: PayloadAction<Partial<Products> & { _id: string }>
        ) => {
            const index = state.products.findIndex(
                (product) => product._id === action.payload._id
            );

            if (index !== -1) {
                state.products[index] = {
                    ...state.products[index],
                    ...action.payload,
                };
            }
        },

        removeProduct: (state, action: PayloadAction<string>) => {
            state.products = state.products.filter(
                (product) => product._id !== action.payload
            );
        },
    },

    extraReducers: (builder) => {
        builder
            .addCase(getproducts.pending, (state) => {
                state.isLoading = true;
                state.error = null;
            })

            .addCase(
                getproducts.fulfilled,
                (state, action: PayloadAction<Products[]>) => {
                    state.isLoading = false;
                    state.products = action.payload;
                }
            )

            .addCase(getproducts.rejected, (state, action) => {
                state.isLoading = false;
                state.error =
                    action.payload || "Failed to fetch products";
            });
    },
});

export const { clearRolesError, updateProduct, removeProduct } =
    productsSlice.actions;

export default productsSlice.reducer;