"use client";

import { useCallback, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";

import type { AppDispatch, RootState } from "../redux/store";
import {
    getInventoryBalances,
    getInventoryReservations,
    getInventoryTransactions,
    type InventoryListKey,
} from "../redux/slices/inventorySlice";

const thunkFor = {
    balances: getInventoryBalances,
    transactions: getInventoryTransactions,
    reservations: getInventoryReservations,
} as const;

/** Loads an inventory list into the store once a token is available and exposes a refresh action. */
const useInventoryList = (key: InventoryListKey) => {
    const dispatch = useDispatch<AppDispatch>();
    const token = useSelector((state: RootState) => state.auth.user?.token);
    const list = useSelector((state: RootState) => state.inventory[key]);

    const refresh = useCallback(() => {
        dispatch(thunkFor[key]());
    }, [dispatch, key]);

    useEffect(() => {
        if (token) refresh();
    }, [token, refresh]);

    return { ...list, refresh };
};

export default useInventoryList;
