import React from "react";
import {
  FiActivity,
  FiBarChart2,
  FiClipboard,
  FiLayers,
  FiLock,
  FiPackage,
  FiRefreshCw,
  FiRepeat,
  FiSliders,
} from "react-icons/fi";
import type { InventoryListKey } from "../redux/slices/inventorySlice";

export interface InventoryNavLink {
  href: string;
  label: string;
  icon?: React.ReactNode;
  /** Inventory slice list whose record count is shown next to the link. */
  countKey?: InventoryListKey;
}

export interface InventoryNavSection {
  id: string;
  label: string;
  icon: React.ReactNode;
  /** Set for a single page; sections with `links` render as a nested dropdown instead. */
  href?: string;
  links?: InventoryNavLink[];
}

// Single source of truth for the sidebar's Inventory menu and the inventory page tabs.
export const inventoryNav: InventoryNavSection[] = [
  {
    id: "inventory-dashboard",
    label: "Dashboard",
    icon: <FiBarChart2 />,
    href: "/inventory/dashboard",
  },
  {
    id: "inventory-stock",
    label: "Stock",
    icon: <FiPackage />,
    links: [
      {
        href: "/inventory/stock",
        label: "Inventory",
        icon: <FiLayers />,
        countKey: "balances",
      },
      {
        href: "/inventory/movements",
        label: "Stock Movements",
        icon: <FiActivity />,
        countKey: "transactions",
      },
      {
        href: "/inventory/reserved",
        label: "Reservations",
        icon: <FiLock />,
        countKey: "reservations",
      },
    ],
  },
  {
    id: "inventory-operations",
    label: "Operations",
    icon: <FiRefreshCw />,
    links: [
      { href: "/inventory/transfers", label: "Transfers", icon: <FiRepeat /> },
      {
        href: "/inventory/adjustments",
        label: "Adjustments",
        icon: <FiSliders />,
      },
      {
        href: "/inventory/counts",
        label: "Stock Counts",
        icon: <FiClipboard />,
      },
    ],
  },
];

export const findInventorySection = (href: string) =>
  inventoryNav.find(
    (section) =>
      section.href === href ||
      section.links?.some((link) => link.href === href),
  );
