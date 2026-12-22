"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { FiChevronLeft, FiChevronRight, FiHeart, FiPackage, FiShoppingBag } from "react-icons/fi";
import BrandLogo from "@/app/commonComponents/brandLogo/BrandLogo";
import { useLocale } from "@/app/store/locale/LocaleContext";
import { RootState, AppDispatch } from "@/app/redux/store";
import { useDispatch, useSelector } from "react-redux";
import { usePathname } from "next/navigation";
import { getPublicCategory } from "@/app/redux/slices/publicCategory";
import { openCartDrawer, selectCartCount } from "@/app/redux/slices/storeCartSlice";
import CategoryMenu from "./CategoryMenu";
import HeaderSearch from "../HeaderSearch/HeaderSearch";
import "./Header.css";

const Header = () => {
  const pathname = usePathname();
  const { t, localize, dir } = useLocale();
  const dispatch = useDispatch<AppDispatch>();
  const [scrolled, setScrolled] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const categoriesRef = useRef<HTMLDivElement>(null);

  const { publicategory, isLoading } = useSelector(
    (state: RootState) => state.publicCategory,
  );
  const cartCount = useSelector(selectCartCount);
  const wishlistCount = useSelector(
    (state: RootState) => state.storeCart.wishlist.length,
  );

  // Categories power the nav on every /store/* route, so fetch them here
  // once per session rather than relying on another page to have done it.
  useEffect(() => {
    dispatch(getPublicCategory());
  }, [dispatch]);

  // Only display active categories.
  const categories = useMemo(
    () =>
      Array.isArray(publicategory)
        ? publicategory.filter((category) => category.status === "ACTIVE" && category.slug)
        : [],
    [publicategory],
  );

  const navItems = useMemo(() =>
    categories.map((category) => ({
      id: category._id,
      href: `/store/category/${category.slug}`,
      label: localize(category.name, category),
    })),
    [categories, localize],
  );

  const [showSlider, setShowSlider] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled((prev) => (prev ? y > 20 : y > 120));
    };

    window.addEventListener("scroll", onScroll, { passive: true });

    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Keep slider arrows synchronized with the scroll position.
  useEffect(() => {
    const element = categoriesRef.current;

    const track = element?.firstElementChild;
    const wrapper = element?.parentElement;
    if (!element || !track || !wrapper) return;

    const updateScrollButtons = () => {
      const total = element.scrollWidth - element.clientWidth;
      const offset = dir === "rtl" ? total + element.scrollLeft : element.scrollLeft;
      setCanScrollLeft(offset > 2);
      setCanScrollRight(offset < total - 2);
    };

    // Compare the full row with the available width before reserving arrow space.
    const measure = () => {
      setShowSlider(track.scrollWidth > wrapper.clientWidth);
      const active = track.querySelector('[aria-current="page"]');
      if (active) {
        const link = active.getBoundingClientRect();
        const row = element.getBoundingClientRect();
        if (link.left < row.left || link.right > row.right) {
          element.scrollLeft += link.left - row.left + (link.width - row.width) / 2;
        }
      }
      updateScrollButtons();
    };
    measure();

    element.addEventListener("scroll", updateScrollButtons, {
      passive: true,
    });

    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(element);
    resizeObserver.observe(track);

    return () => {
      element.removeEventListener("scroll", updateScrollButtons);
      resizeObserver.disconnect();
    };
  }, [navItems, isLoading, dir, pathname]);

  const handleCategoryScroll = (direction: "left" | "right") => {
    const row = categoriesRef.current;
    if (!row) return;
    row.scrollBy({
      left: row.clientWidth * 0.8 * (direction === "left" ? -1 : 1),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  };

  return (
    <header
      className={scrolled ? "store-header is-scrolled" : "store-header"}
    >
      <div className="store-header-row">
        <div className="store-header-start">
          <CategoryMenu categories={categories} />

          <Link href="/" className="store-header-logo">
            <BrandLogo tone="dark" size="md" />
          </Link>
        </div>

        <HeaderSearch />

        <div className="store-header-icons">
          <Link
            href="/store/orders"
            className="store-header-icon"
            aria-label={t("orders.title")}
            title={t("orders.title")}
          >
            <FiPackage size={21} aria-hidden="true" />
            <span className="store-action-label">{t("orders.title")}</span>
          </Link>

          <Link
            href="/store/wishlist"
            className="store-header-icon"
            aria-label={`${t("nav.wishlist")} (${wishlistCount})`}
          >
            <FiHeart size={21} aria-hidden="true" />
            <span className="store-action-label">{t("nav.wishlist")}</span>
            {wishlistCount > 0 && (
              <span key={wishlistCount} className="store-header-badge is-dark">
                {wishlistCount > 99 ? "99+" : wishlistCount}
              </span>
            )}
          </Link>

          <button
            type="button"
            className="store-header-icon"
            aria-label={`${t("nav.bag")} (${cartCount})`}
            data-cart-target=""
            onClick={() => dispatch(openCartDrawer())}
          >
            <FiShoppingBag size={21} aria-hidden="true" />
            <span className="store-action-label">{t("nav.bag")}</span>
            {cartCount > 0 && (
              <span key={cartCount} className="store-header-badge">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </button>
        </div>
      </div>

      <nav
        id="store-header-nav"
        hidden={!navItems.length}
        aria-label={t("nav.allCategories")}
        className={`store-header-nav${
          showSlider && !isLoading ? " has-category-slider" : ""
        }`}
      >
        <div className="store-header-nav-inner">
          {showSlider && !isLoading && (
            <button
              type="button"
              className="store-category-arrow store-category-arrow-left"
              onClick={() => handleCategoryScroll("left")}
              disabled={!canScrollLeft}
              aria-label={t(dir === "rtl" ? "slider.next" : "slider.prev")}
            >
              <FiChevronLeft size={20} />
            </button>
          )}

          <div className="store-header-categories" ref={categoriesRef}>
            <div className="store-category-track">
              {navItems.map((category) => (
                <Link
                  key={category.id}
                  href={category.href}
                  aria-current={pathname === category.href ? "page" : undefined}
                >
                  {category.label}
                </Link>
              ))}
            </div>
          </div>

          {showSlider && !isLoading && (
            <button
              type="button"
              className="store-category-arrow store-category-arrow-right"
              onClick={() => handleCategoryScroll("right")}
              disabled={!canScrollRight}
              aria-label={t(dir === "rtl" ? "slider.prev" : "slider.next")}
            >
              <FiChevronRight size={20} />
            </button>
          )}
        </div>
      </nav>
    </header>
  );
};

export default Header;
