"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import {
  FiArchive,
  FiBox,
  FiChevronDown,
  FiGrid,
  FiHome,
  FiLogOut,
  FiMenu,
  FiShield,
  FiShoppingBag,
  FiUsers,
  FiX,
  FiGlobe,
} from "react-icons/fi";
import BrandLogo from "@/app/commonComponents/brandLogo/BrandLogo";
import { logout } from "@/app/redux/slices/loginSlice";
import { persistor, type AppDispatch, type RootState } from "@/app/redux/store";
import { inventoryNav } from "@/app/inventory/inventoryNav";
import type { InventoryListKey } from "@/app/redux/slices/inventorySlice";
import { clearInventory } from "@/app/redux/slices/inventorySlice";
import { landingPageSections } from "@/app/website/landingPageSections";
import "./sidebarStyle.css";

interface SidebarProps {
  onLogout?: () => void;
}

interface NavItem {
  href: string;
  label: string;
  icon?: React.ReactNode;
  countKey?: InventoryListKey;
}

interface NavSubGroup {
  id: string;
  label: string;
  icon?: React.ReactNode;
  links: NavItem[];
}

type NavEntry = NavItem | NavSubGroup;

interface NavGroup {
  id: string;
  label: string;
  icon: React.ReactNode;
  links: NavEntry[];
}

const isSubGroup = (entry: NavEntry): entry is NavSubGroup => "links" in entry;

type LooseRecord = Record<string, unknown>;

const asRecord = (value: unknown): LooseRecord =>
  value && typeof value === "object" ? (value as LooseRecord) : {};

const asText = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

// The login response may nest the user under `user` or `data.user` and use different name fields.
const getProfile = (auth: unknown) => {
  const root = asRecord(auth);
  const data = asRecord(root.data);
  const user = asRecord(root.user ?? data.user ?? root.data);

  const email = asText(user.email) || asText(root.email);
  const name =
    asText(user.name) ||
    asText(user.fullName) ||
    `${asText(user.firstName)} ${asText(user.lastName)}`.trim() ||
    asText(user.username) ||
    (email ? email.split("@")[0] : "") ||
    "Admin";
  const role = asText(asRecord(user.role).name) || asText(user.role);

  return { name, email, role };
};

const leafLinks = (entries: NavEntry[]): NavItem[] =>
  entries.flatMap((entry) => (isSubGroup(entry) ? entry.links : [entry]));

const mainLinks: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: <FiHome /> },
  { href: "/orders", label: "Orders", icon: <FiShoppingBag /> },
  { href: "/customers", label: "Customers", icon: <FiUsers /> },
  { href: "/wearhouse", label: "Warehouses", icon: <FiGrid /> },
  { href: "/users", label: "Users", icon: <FiUsers /> },
  { href: "/roles", label: "Roles & Permissions", icon: <FiShield /> },
];

const catalogGroups: NavGroup[] = [
  {
    id: "products",
    label: "Products",
    icon: <FiBox />,
    links: [
      { href: "/product", label: "Products" },
      { href: "/product/collections", label: "Collections" },
      { href: "/category", label: "Categories" },
      { href: "/brands", label: "Brands" },
      { href: "/attributes", label: "Attributes" },
    ],
  },
  {
    id: "inventory",
    label: "Inventory",
    icon: <FiArchive />,
    links: inventoryNav.map((section) =>
      section.links
        ? {
            id: section.id,
            label: section.label,
            icon: section.icon,
            links: section.links,
          }
        : {
            href: section.href ?? "/inventory",
            label: section.label,
            icon: section.icon,
          },
    ),
  },
  {
    id: "CMS",
    label: "CMS",
    icon: <FiGlobe />,
    links: [
      {
        id: "landing-page",
        label: "Landing Page",
        links: [
          { href: "/website/landing-page", label: "All Sections" },
          ...landingPageSections.map((section) => ({
            href: `/website/landing-page/${section.slug}`,
            label: section.label,
          })),
        ],
      },
      // {
      //   href: "/website/posts",
      //   label: "Posts",
      // },
      // {
      //   href: "/website/media",
      //   label: "Media",
      // },
    ],
  },
];

const ALL_NAV_HREFS = [
  ...mainLinks,
  ...catalogGroups.flatMap((group) => leafLinks(group.links)),
].map((link) => link.href);

const Sidebar: React.FC<SidebarProps> = ({ onLogout }) => {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const authState = useSelector((state: RootState) => state.auth.user);
  const profile = getProfile(authState);
  const inventoryState = useSelector((state: RootState) => state.inventory);

  // Only shown once a list has actually been fetched, so a 0 always means "none", not "not loaded".
  const countFor = (key?: InventoryListKey) =>
    key && inventoryState[key].lastFetched
      ? inventoryState[key].items.length
      : undefined;

  // Matches the route itself and any nested route, e.g. /product/createproduct,
  // unless a more specific sidebar link matches (e.g. "All Sections" vs "Hero Banner").
  const isActive = (path: string) => {
    const matches = (href: string) =>
      pathname === href || pathname.startsWith(`${href}/`);
    if (!matches(path)) return false;
    return !ALL_NAV_HREFS.some(
      (href) =>
        href.length > path.length &&
        href.startsWith(`${path}/`) &&
        matches(href),
    );
  };

  const hasActiveLink = (entries: NavEntry[]) =>
    leafLinks(entries).some((link) => isActive(link.href));

  const [mobileOpen, setMobileOpen] = useState(false);
  // Only stores menus the user toggled; others stay open while one of their pages is active.
  const [menuToggles, setMenuToggles] = useState<Record<string, boolean>>({});

  const isMenuOpen = (id: string, entries: NavEntry[]) =>
    menuToggles[id] ?? hasActiveLink(entries);

  const toggleMenu = (id: string, entries: NavEntry[]) =>
    setMenuToggles((toggles) => ({
      ...toggles,
      [id]: !isMenuOpen(id, entries),
    }));

  useEffect(() => {
    if (!mobileOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  const closeMobileSidebar = () => setMobileOpen(false);

  const handleLogout = async () => {
    setMobileOpen(false);

    dispatch(logout());
    dispatch(clearInventory());

    // Clear redux-persist storage
    await persistor.flush();
    await persistor.purge();

    if (onLogout) {
      onLogout();
    }

    router.push("/login");
  };

  const initials = profile.name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const renderLink = (item: NavItem) => {
    const active = isActive(item.href);

    return (
      <Link
        key={item.href}
        href={item.href}
        className={`sidebar-link ${active ? "active" : ""}`}
        aria-current={active ? "page" : undefined}
        onClick={closeMobileSidebar}
      >
        <span className="sidebar-icon">{item.icon}</span>
        <span className="sidebar-link-text">{item.label}</span>
      </Link>
    );
  };

  const renderSubmenuLink = (item: NavItem, focusable: boolean) => {
    const active = isActive(item.href);
    const count = countFor(item.countKey);

    return (
      <Link
        key={item.href}
        href={item.href}
        className={active ? "active" : ""}
        aria-current={active ? "page" : undefined}
        tabIndex={focusable ? undefined : -1}
        onClick={closeMobileSidebar}
      >
        {item.icon && <span className="submenu-icon">{item.icon}</span>}
        <span className="sidebar-link-text">{item.label}</span>
        {count !== undefined && (
          <span className="submenu-count" aria-label={`${count} records`}>
            {count > 999 ? "999+" : count}
          </span>
        )}
      </Link>
    );
  };

  const renderSubGroup = (subGroup: NavSubGroup, parentOpen: boolean) => {
    const open = isMenuOpen(subGroup.id, subGroup.links);
    const menuId = `sidebar-${subGroup.id}-menu`;

    return (
      <div key={subGroup.id} className={`submenu-group ${open ? "open" : ""}`}>
        <button
          type="button"
          className={`submenu-group-btn ${hasActiveLink(subGroup.links) ? "has-active" : ""}`}
          onClick={() => toggleMenu(subGroup.id, subGroup.links)}
          aria-expanded={open}
          aria-controls={menuId}
          tabIndex={parentOpen ? undefined : -1}
        >
          {subGroup.icon && (
            <span className="submenu-icon">{subGroup.icon}</span>
          )}
          <span className="sidebar-link-text">{subGroup.label}</span>
          <FiChevronDown className="arrow-icon" aria-hidden="true" />
        </button>

        <div className="submenu" id={menuId}>
          <div className="submenu-inner">
            {subGroup.links.map((item) =>
              renderSubmenuLink(item, parentOpen && open),
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderGroup = (group: NavGroup) => {
    const open = isMenuOpen(group.id, group.links);
    const menuId = `sidebar-${group.id}-menu`;

    return (
      <div key={group.id} className={`sidebar-dropdown ${open ? "open" : ""}`}>
        <button
          type="button"
          className={`sidebar-link dropdown-btn ${hasActiveLink(group.links) ? "has-active" : ""}`}
          onClick={() => toggleMenu(group.id, group.links)}
          aria-expanded={open}
          aria-controls={menuId}
        >
          <span className="sidebar-icon">{group.icon}</span>
          <span className="sidebar-link-text">{group.label}</span>
          <span className="sidebar-count" aria-hidden="true">
            {leafLinks(group.links).length}
          </span>
          <FiChevronDown className="arrow-icon" aria-hidden="true" />
        </button>

        <div className="submenu" id={menuId}>
          <div className="submenu-inner">
            {group.links.map((entry) =>
              isSubGroup(entry)
                ? renderSubGroup(entry, open)
                : renderSubmenuLink(entry, open),
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <button
        type="button"
        className="admin-sidebar-toggle"
        onClick={() => setMobileOpen(true)}
        aria-label="Open navigation"
        aria-expanded={mobileOpen}
        aria-controls="admin-sidebar"
      >
        <FiMenu />
      </button>

      {mobileOpen && (
        <div
          className="admin-sidebar-backdrop"
          onClick={closeMobileSidebar}
          aria-hidden="true"
        />
      )}

      <aside
        id="admin-sidebar"
        className={`admin-sidebar ${mobileOpen ? "open" : ""}`}
      >
        <div className="sidebar-header">
          <Link
            href="/dashboard"
            className="sidebar-brand"
            onClick={closeMobileSidebar}
            aria-label="StyleVora admin dashboard"
          >
            <BrandLogo tone="light" size="sm" framed />
            <small className="sidebar-brand-caption">Admin Dashboard</small>
          </Link>

          <button
            type="button"
            className="sidebar-close"
            onClick={closeMobileSidebar}
            aria-label="Close navigation"
          >
            <FiX />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <span className="sidebar-section-label">Main</span>
          {mainLinks.map(renderLink)}

          <span className="sidebar-section-label">Catalog</span>
          {catalogGroups.map(renderGroup)}
          {/* 
          <span className="sidebar-section-label">System</span>
          {renderLink({
            href: "/settings",
            label: "Settings",
            icon: <FiSettings />,
          })} */}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <span className="sidebar-avatar" aria-hidden="true">
              {initials}
            </span>
            <span className="sidebar-user-text">
              <strong title={profile.name}>{profile.name}</strong>
              {profile.email && (
                <small title={profile.email}>{profile.email}</small>
              )}
              {profile.role && (
                <span className="sidebar-user-role">{profile.role}</span>
              )}
            </span>
          </div>

          <button type="button" className="logout-btn" onClick={handleLogout}>
            <FiLogOut className="sidebar-icon" />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
