"use client";

import { configureStore } from "@reduxjs/toolkit";
import { persistStore, persistReducer } from "redux-persist";

import storage from "redux-persist/lib/storage";

import authReducer from "./slices/loginSlice";
import roleReducer from "./slices/roleSlice";
import permissionReducer from "./slices/permissionSlice";
import userReducer from "./slices/userSlice";
import wearhouseReducer from "./slices/wearhouseSlice";
import categoryReducer from "./slices/categorySlice";
import brandsReducer from "./slices/brandsSlice";
import attributeReducer from "./slices/attributeSlice";
import productReducer from "./slices/productSlice";
import inventoryReducer from "./slices/inventorySlice";
import publicDataReducer from "./slices/getPublicSlice";
import publicCategoryReducer from "./slices/publicCategory";
import storeCartReducer from "./slices/storeCartSlice";
import landingPageReducer from "./slices/landingPageSlice";
import storeCustomerReducer from "./slices/storeCustomerSlice";
/* =========================================================
   Persist Configuration
========================================================= */

const authPersistConfig = {
  key: "auth",
  storage,
};

const rolePersistConfig = {
  key: "roles",
  storage,
};

const permissionPersistConfig = {
  key: "permissions",
  storage,
};

const userPersistConfig = {
  key: "users",
  storage,
};

const wearhousePersistConfig = {
  key: "wearhouse",
  storage,
};

const categoryPersistConfig = {
  key: "category",
  storage,
};

const brandsPersistConfig = {
  key: "brands",
  storage,
};

const attributePersistConfig = {
  key: "attributes",
  storage,
};

const productsPersistConfig = {
  key: "products",
  storage,
};

const publicDataPersistConfig = {
  key: "publicData",
  storage,
};

const publicCategoryPersistConfig = {
  key: "publicCategory",
  storage,
};

// Only the bag contents and wishlist survive reloads; drawer/toast are transient UI state.
const storeCartPersistConfig = {
  key: "storeCart",
  storage,
  whitelist: ["items", "wishlist"],
};

/* =========================================================
   Persisted Reducers
========================================================= */

const persistedAuthReducer = persistReducer(authPersistConfig, authReducer);

const persistedRoleReducer = persistReducer(rolePersistConfig, roleReducer);

const persistedPermissionReducer = persistReducer(
  permissionPersistConfig,
  permissionReducer,
);

const persistedUserReducer = persistReducer(userPersistConfig, userReducer);

const persistedWearhouseReducer = persistReducer(
  wearhousePersistConfig,
  wearhouseReducer,
);

const persistedCategoryReducer = persistReducer(
  categoryPersistConfig,
  categoryReducer,
);

const persistedBrandsReducer = persistReducer(
  brandsPersistConfig,
  brandsReducer,
);

const persistedAttributeReducer = persistReducer(
  attributePersistConfig,
  attributeReducer,
);

const persistedProductReducer = persistReducer(
  productsPersistConfig,
  productReducer,
);

const persistedPublicDataReducer = persistReducer(
  publicDataPersistConfig,
  publicDataReducer,
);

const persistedPublicCategoryReducer = persistReducer(
  publicCategoryPersistConfig,
  publicCategoryReducer,
);

const persistedStoreCartReducer = persistReducer(
  storeCartPersistConfig,
  storeCartReducer,
);

const persistedStoreCustomerReducer = persistReducer(
  { key: "storeCustomer", storage },
  storeCustomerReducer,
);

/* =========================================================
   Redux Store
========================================================= */

export const store = configureStore({
  reducer: {
    auth: persistedAuthReducer,
    roles: persistedRoleReducer,
    users: persistedUserReducer,
    permissions: persistedPermissionReducer,
    wearhouse: persistedWearhouseReducer,
    category: persistedCategoryReducer,
    brands: persistedBrandsReducer,
    attribute: persistedAttributeReducer,
    products: persistedProductReducer,
    publicData: persistedPublicDataReducer,
    publicCategory: persistedPublicCategoryReducer,
    inventory: inventoryReducer,
    storeCart: persistedStoreCartReducer,
    storeCustomer: persistedStoreCustomerReducer,
    landingPage: landingPageReducer,
  },

  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [
          "persist/PERSIST",
          "persist/REHYDRATE",
          "persist/PAUSE",
          "persist/FLUSH",
          "persist/PURGE",
          "persist/REGISTER",
        ],
      },
    }),

  devTools: process.env.NODE_ENV !== "production",
});

/* =========================================================
   Persistor
========================================================= */

export const persistor = persistStore(store);

/* =========================================================
   Types
========================================================= */

export type RootState = ReturnType<typeof store.getState>;

export type AppDispatch = typeof store.dispatch;
