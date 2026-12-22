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

export interface GetPublicData {
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
}

// Media uploaded via the Hero Section CMS editor (app/website/landing-page/[slug]/page.tsx)
// may come back as a single value, an array of values, or an array of objects with a `url`.
export type HeroMediaField =
  | string
  | string[]
  | { url?: string }
  | { url?: string }[]
  | null;

// The API stores one array entry per uploaded hero slider image, each carrying its own
// heading/subheading (duplicated across entries saved together) plus whichever image
// field applies.
export interface HeroSectionEntry {
  _id?: string;
  heading?: string;
  subheading?: string;
  imageUrl?: HeroMediaField;
  // Fallback field names in case the API uses the singular/plural forms instead.
  image?: HeroMediaField;
  images?: HeroMediaField;
}

export type HeroSection = HeroSectionEntry[];

// Shared helper: CMS uploads can come back as a single string, an array of strings, or an
// array of `{ url }` objects — normalize every shape into a flat list of URLs. Used by both
// the storefront HeroBanner and the CMS hero section table/modal.
export const normalizeHeroMediaUrls = (
  field: HeroMediaField | undefined,
): string[] => {
  if (!field) return [];

  const values = Array.isArray(field) ? field : [field];

  return values
    .map((value) => (typeof value === "string" ? value : value?.url))
    .filter((url): url is string => Boolean(url && url.trim()));
};

export const getHeroEntryImageUrl = (
  entry: HeroSectionEntry,
): string | undefined =>
  normalizeHeroMediaUrls(entry.imageUrl ?? entry.image ?? entry.images)[0];

// The homepage hero video is a single, separate field (sibling of heroSection), not
// one of the heroSection array entries. It's still an identifiable document on the
// backend (carries its own _id) so it can be edited/deleted the same way as a
// heroSection entry.
export interface HeroVideo {
  _id?: string;
  videoUrl?: string;
  contentType?: string;
  heading?: string;
  subheading?: string;
}

export interface Homepage {
  topNavBarText?: string;
  heroSection?: HeroSection;
  heroVideo?: HeroVideo;
}

export interface PublicData {
  _id: string;
  name: string;
  code?: string;
  phone?: string;
  status?: string;
  address?: GetPublicData;
  imageUrl?: string | null;
  coverImageUrl?: string | null;
  homepage?: Homepage;
  createdAt?: string;
  updatedAt?: string;
}

interface PublicDataState {
  publicData: PublicData[];
  isLoading: boolean;
  error: string | null;
}

interface ApiResponse {
  settings?: PublicData[] | PublicData;
  data?: PublicData[] | PublicData;
  message?: string;
}

const initialState: PublicDataState = {
  publicData: [],
  isLoading: false,
  error: null,
};

// ====================
// Fetch Public Settings
// ====================

export const getPublicData = createAsyncThunk<
  PublicData[],
  void,
  {
    state: RootState;
    rejectValue: string;
  }
>(
  "publicData/getPublicData",
  async (_, { getState, rejectWithValue }) => {
    try {
      const token = getState().auth.user?.token;

      const response = await axios.get<ApiResponse>(
        `${process.env.NEXT_PUBLIC_API_URL}/site-settings/public`,
        {
          headers: token
            ? { Authorization: `Bearer ${token}` }
            : undefined,
        }
      );

      const responseData = response.data;

      // Support APIs returning an array or a single settings object.
      const result =
        responseData?.settings ??
        responseData?.data ??
        responseData;

      const list = Array.isArray(result)
        ? result
        : result && typeof result === "object" && "_id" in result
          ? [result as PublicData]
          : [];

      return list;
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        return rejectWithValue(
          error.response?.data?.message ??
            error.message ??
            "Failed to fetch public settings"
        );
      }

      return rejectWithValue("Failed to fetch public settings");
    }
  }
);

// ====================
// Slice
// ====================

const publicDataSlice = createSlice({
  name: "publicData",
  initialState,

  reducers: {
    addPublicData: (state, action: PayloadAction<PublicData>) => {
      const existingIndex = state.publicData.findIndex(
        (item) => item._id === action.payload._id
      );

      if (existingIndex !== -1) {
        state.publicData[existingIndex] = action.payload;
      } else {
        state.publicData.unshift(action.payload);
      }
    },

    updatePublicData: (state, action: PayloadAction<PublicData>) => {
      const index = state.publicData.findIndex(
        (item) => item._id === action.payload._id
      );

      if (index !== -1) {
        state.publicData[index] = {
          ...state.publicData[index],
          ...action.payload,
        };
      }
    },

    deletePublicData: (state, action: PayloadAction<string>) => {
      state.publicData = state.publicData.filter(
        (item) => item._id !== action.payload
      );
    },

    clearPublicDataError: (state) => {
      state.error = null;
    },

    clearPublicData: (state) => {
      state.publicData = [];
      state.error = null;
    },
  },

  extraReducers: (builder) => {
    builder
      .addCase(getPublicData.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(getPublicData.fulfilled, (state, action) => {
        state.isLoading = false;
        state.publicData = action.payload;
        state.error = null;
      })
      .addCase(getPublicData.rejected, (state, action) => {
        state.isLoading = false;
        state.error =
          action.payload ?? "Failed to fetch public settings";
      });
  },
});

// ====================
// Selectors
// ====================

export const selectPublicData = (state: RootState) =>
  state.publicData.publicData;

export const selectPublicDataLoading = (state: RootState) =>
  state.publicData.isLoading;

export const selectPublicDataError = (state: RootState) =>
  state.publicData.error;

// ====================
// Exports
// ====================

export const {
  addPublicData,
  updatePublicData,
  deletePublicData,
  clearPublicDataError,
  clearPublicData,
} = publicDataSlice.actions;

export default publicDataSlice.reducer;