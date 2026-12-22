import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { RootState } from "../store";

// Storefront shopping bag + wishlist. Items/wishlist are persisted (see store.tsx);
// drawer and toast state are transient UI state.

export const MAX_ITEM_QUANTITY = 99;
export const FREE_SHIPPING_THRESHOLD = 300;
export const STANDARD_SHIPPING_FEE = 20;

export interface CartItem {
  freeDelivery?: boolean;
  /** Unique per product + variant, so the same product in two sizes is two lines. */
  key: string;
  id: string;
  /** Catalog variant that is priced and stocked on the server (absent for built-in demo products). */
  variantId?: string;
  /** Product slug for linking back to the product page. */
  slug?: string;
  name: string;
  /** Arabic product name from the API, when provided. */
  nameAr?: string;
  image: string;
  /** Unit price in base AED. */
  price: number;
  originalPrice?: number;
  variant?: string;
  quantity: number;
}

export interface WishlistItem {
  freeDelivery?: boolean;
  id: string;
  variantId?: string;
  slug?: string;
  href?: string;
  name: string;
  nameAr?: string;
  image: string;
  price: number;
  originalPrice?: number;
}

export interface StoreToast {
  id: number;
  kind: "cart" | "wishlist-add" | "wishlist-remove" | "info";
  title: string;
  titleAr?: string;
  image?: string;
}

interface StoreCartState {
  items: CartItem[];
  wishlist: WishlistItem[];
  drawerOpen: boolean;
  toast: StoreToast | null;
}

const initialState: StoreCartState = {
  items: [],
  wishlist: [],
  drawerOpen: false,
  toast: null,
};

export const cartItemKey = (id: string, variant?: string) =>
  variant ? `${id}::${variant}` : id;

const clampQuantity = (quantity: number) =>
  Math.min(MAX_ITEM_QUANTITY, Math.max(1, Math.floor(quantity) || 1));

let toastSeq = 0;

const storeCartSlice = createSlice({
  name: "storeCart",
  initialState,
  reducers: {
    addToCart: {
      reducer: (
        state,
        action: PayloadAction<{
          item: Omit<CartItem, "key" | "quantity">;
          quantity: number;
          openDrawer: boolean;
          toastId: number;
        }>,
      ) => {
        const { item, quantity, openDrawer, toastId } = action.payload;
        const key = cartItemKey(item.id, item.variantId ?? item.variant);
        const existing = state.items.find((line) => line.key === key);

        if (existing) {
          existing.freeDelivery = item.freeDelivery;
          existing.quantity = clampQuantity(existing.quantity + quantity);
        } else {
          state.items.unshift({ ...item, key, quantity: clampQuantity(quantity) });
        }

        if (openDrawer) state.drawerOpen = true;
        state.toast = { id: toastId, kind: "cart", title: item.name, titleAr: item.nameAr, image: item.image };
      },
      prepare: (
        item: Omit<CartItem, "key" | "quantity">,
        quantity = 1,
        openDrawer = true,
      ) => ({ payload: { item, quantity, openDrawer, toastId: ++toastSeq } }),
    },

    setCartQuantity: (state, action: PayloadAction<{ key: string; quantity: number }>) => {
      const line = state.items.find((item) => item.key === action.payload.key);
      if (line) line.quantity = clampQuantity(action.payload.quantity);
    },

    removeFromCart: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter((item) => item.key !== action.payload);
    },

    clearCart: (state) => {
      state.items = [];
    },

    toggleWishlist: {
      reducer: (state, action: PayloadAction<{ item: WishlistItem; toastId: number }>) => {
        const { item, toastId } = action.payload;
        const exists = state.wishlist.some((entry) => entry.id === item.id);

        state.wishlist = exists
          ? state.wishlist.filter((entry) => entry.id !== item.id)
          : [item, ...state.wishlist];

        state.toast = {
          id: toastId,
          kind: exists ? "wishlist-remove" : "wishlist-add",
          title: item.name,
          titleAr: item.nameAr,
          image: item.image,
        };
      },
      prepare: (item: WishlistItem) => ({ payload: { item, toastId: ++toastSeq } }),
    },

    openCartDrawer: (state) => {
      state.drawerOpen = true;
    },

    closeCartDrawer: (state) => {
      state.drawerOpen = false;
    },

    dismissToast: (state, action: PayloadAction<number | undefined>) => {
      if (action.payload === undefined || state.toast?.id === action.payload) {
        state.toast = null;
      }
    },
  },
});

export const selectCartItems = (state: RootState) => state.storeCart.items;
export const selectWishlist = (state: RootState) => state.storeCart.wishlist;
export const selectCartCount = (state: RootState) =>
  state.storeCart.items.reduce((sum, item) => sum + item.quantity, 0);
export const selectCartSubtotal = (state: RootState) =>
  state.storeCart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);

export const shippingFor = (subtotal: number, items: readonly { freeDelivery?: boolean }[]) =>
  subtotal <= 0 || subtotal >= FREE_SHIPPING_THRESHOLD ||
  (items.length > 0 && items.every((item) => item.freeDelivery === true)) ? 0 : STANDARD_SHIPPING_FEE;

export const {
  addToCart,
  setCartQuantity,
  removeFromCart,
  clearCart,
  toggleWishlist,
  openCartDrawer,
  closeCartDrawer,
  dismissToast,
} = storeCartSlice.actions;

export default storeCartSlice.reducer;
