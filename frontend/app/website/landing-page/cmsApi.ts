"use client";

import { useMemo } from "react";
import { useSelector } from "react-redux";
import axios from "axios";
import type { RootState } from "../../redux/store";
import { getApiBase } from "../landingPageTypes";

export const LANDING_API = () => `${getApiBase()}/landing-page`;

/** Authenticated axios config for admin CMS calls. */
export const useAuthConfig = () => {
  const token = useSelector((state: RootState) => state.auth?.user?.token);
  return useMemo(() => ({ headers: { Authorization: `Bearer ${token ?? ""}` } }), [token]);
};

export const errorMessage = (error: unknown, fallback = "Something went wrong. Please try again.") => {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string; error?: string } | undefined;
    return data?.message || data?.error || error.message || fallback;
  }
  return fallback;
};
