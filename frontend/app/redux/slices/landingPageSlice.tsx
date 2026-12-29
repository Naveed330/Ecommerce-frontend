import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import axios from "axios";
import { getApiBase, type LandingSection } from "@/app/website/landingPageTypes";

interface LandingPageState {
  sections: LandingSection[];
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
}

const initialState: LandingPageState = {
  sections: [],
  status: "idle",
  error: null,
};

export const fetchLandingPage = createAsyncThunk<LandingSection[], void, { rejectValue: string }>(
  "landingPage/fetch",
  async (_, { rejectWithValue }) => {
    try {
      const response = await axios.get<{ sections?: LandingSection[] }>(`${getApiBase()}/landing-page`);
      return Array.isArray(response.data?.sections) ? response.data.sections : [];
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        return rejectWithValue(error.response?.data?.message ?? error.message ?? "Failed to load landing page");
      }
      return rejectWithValue("Failed to load landing page");
    }
  },
);

const landingPageSlice = createSlice({
  name: "landingPage",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchLandingPage.pending, (state) => {
        if (state.status !== "succeeded") state.status = "loading";
        state.error = null;
      })
      .addCase(fetchLandingPage.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.sections = action.payload;
      })
      .addCase(fetchLandingPage.rejected, (state, action) => {
        state.status = state.sections.length ? "succeeded" : "failed";
        state.error = action.payload ?? "Failed to load landing page";
      });
  },
});

export default landingPageSlice.reducer;
