"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "@/app/redux/store";
import { signOutCustomer } from "@/app/redux/slices/storeCustomerSlice";
import { isUnauthorized } from "./storeApi";

/** Signed-in storefront customer + helpers for expired sessions. */
export function useCustomerSession() {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const token = useSelector((state: RootState) => state.storeCustomer.token);
  const customer = useSelector((state: RootState) => state.storeCustomer.customer);

  const signOut = useCallback(() => {
    dispatch(signOutCustomer());
  }, [dispatch]);

  // Sign-in now happens in the checkout modal, so an expired session just returns to the storefront.
  const requireSignIn = useCallback(() => router.replace("/"), [router]);

  /** Returns true (and signs out) when the API rejected the token. */
  const handleAuthError = useCallback(
    (error: unknown) => {
      if (!isUnauthorized(error)) return false;
      dispatch(signOutCustomer());
      requireSignIn();
      return true;
    },
    [dispatch, requireSignIn],
  );

  return { token, customer, signOut, requireSignIn, handleAuthError };
}

export const customerDisplayName = (customer: { firstName?: string; email?: string } | null) =>
  customer?.firstName?.trim() || customer?.email?.split("@")[0] || "";
