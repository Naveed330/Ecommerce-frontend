import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { RootState } from "../store";
import type { StoreCustomer } from "@/app/store/lib/storeApi";

// Signed-in storefront shopper. Separate from the admin `auth` slice so the two sessions never mix.
interface StoreCustomerState {
  token: string | null;
  customer: StoreCustomer | null;
}

const initialState: StoreCustomerState = {
  token: null,
  customer: null,
};

const storeCustomerSlice = createSlice({
  name: "storeCustomer",
  initialState,
  reducers: {
    setCustomerSession: (state, action: PayloadAction<{ token: string; customer: StoreCustomer }>) => {
      state.token = action.payload.token;
      state.customer = action.payload.customer;
    },
    setCustomerProfile: (state, action: PayloadAction<StoreCustomer>) => {
      state.customer = action.payload;
    },
    signOutCustomer: (state) => {
      state.token = null;
      state.customer = null;
    },
  },
});

export const selectCustomerToken = (state: RootState) => state.storeCustomer.token;
export const selectCustomer = (state: RootState) => state.storeCustomer.customer;

export const { setCustomerSession, setCustomerProfile, signOutCustomer } = storeCustomerSlice.actions;

export default storeCustomerSlice.reducer;
