"use client";

import { Suspense, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCategorySearch } from "../../lib/useCategorySearch";
import { FiArrowRight, FiChevronRight, FiSearch, FiGrid, FiShoppingBag, FiX } from "react-icons/fi";
import { useLocale } from "@/app/store/locale/LocaleContext";
import { fetchProducts } from "@/app/store/lib/storeApi";
import { toProductCard } from "../StoreHome/landingMappers";
import { resolveProductImage, type Product } from "../ProductSection/ProductCard";
import "./HeaderSearch.css";

const MAX_SUGGESTIONS = 6;
const SUGGEST_DEBOUNCE_MS = 220;

const SearchBox = ({ initialQuery = "" }: { initialQuery?: string }) => {
  const router = useRouter();
  const { t, localize, formatPrice } = useLocale();
  const [query, setQuery] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [suggestions, setSuggestions] = useState<{ query: string; products: Product[]; failed?: boolean }>({ query: "", products: [] });

  const trimmed = query.trim();
  const { matches, exactSlug } = useCategorySearch(trimmed);
  const categoryMatches = matches.slice(0, trimmed ? 4 : 8);
  const requestKey = JSON.stringify([trimmed, exactSlug]);
  useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetchProducts({ ...(exactSlug ? { category: exactSlug } : { search: trimmed || undefined }), limit: trimmed ? MAX_SUGGESTIONS : 4, sort: "popular" }, controller.signal).then(
        (data) => setSuggestions({ query: requestKey, products: data.products.map(toProductCard) }),
        () => {
          if (!controller.signal.aborted) setSuggestions({ query: requestKey, products: [], failed: true });
        },
      );
    }, SUGGEST_DEBOUNCE_MS);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [open, trimmed, exactSlug, requestKey]);

  const loading = suggestions.query !== requestKey;
  const productMatches = loading ? [] : suggestions.products;

  const optionCount = categoryMatches.length + productMatches.length;

  useEffect(() => {
    const box = root.current;
    if (!open || !box) return;
    const viewport = window.visualViewport;
    const resize = () => {
      const bottom = viewport ? viewport.height + viewport.offsetTop : window.innerHeight;
      box.style.setProperty("--search-space", `${bottom - box.getBoundingClientRect().bottom - 16}px`);
    };
    const dismiss = (event: PointerEvent) => {
      if (!box.contains(event.target as Node)) {
        setOpen(false);
        setHighlight(-1);
      }
    };
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("scroll", resize, { passive: true });
    viewport?.addEventListener("resize", resize);
    viewport?.addEventListener("scroll", resize);
    document.addEventListener("pointerdown", dismiss);
    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", resize);
      viewport?.removeEventListener("resize", resize);
      viewport?.removeEventListener("scroll", resize);
      document.removeEventListener("pointerdown", dismiss);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (highlight >= 0) {
      document.getElementById(`${listId}-${highlight}`)?.scrollIntoView({ block: "nearest" });
    } else {
      document.getElementById(listId)?.scrollTo(0, 0);
    }
  }, [open, highlight, listId, requestKey]);

  const go = (value: string) => {
    const q = value.trim();
    if (!q) return;
    setOpen(false);
    setQuery(q);
    router.push(`/store/search?q=${encodeURIComponent(q)}`);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const picked = categoryMatches[highlight] ?? productMatches[highlight - categoryMatches.length];
    if (open && picked) {
      setHighlight(-1);
      setOpen(false);
      router.push(picked.href ?? "/store/product");
      return;
    }
    go(query);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setHighlight((index) => Math.min(optionCount - 1, index + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlight((index) => Math.max(-1, index - 1));
    } else if (event.key === "Escape") {
      event.preventDefault();
      setHighlight(-1);
      setOpen(false);
    }
  };

  return (
    <div
      ref={root}
      className={`store-search${open ? " is-open" : ""}`}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
          setHighlight(-1);
        }
      }}
    >
      <form className="store-search-form" role="search" onSubmit={submit}>
        <FiSearch className="store-search-icon" size={18} aria-hidden="true" />
        <input
          ref={input}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          type="search"
          value={query}
          placeholder={t("search.placeholder")}
          aria-label={t("search.placeholder")}
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={open && highlight >= 0 ? `${listId}-${highlight}` : undefined}
          aria-autocomplete="list"
          role="combobox"
          onChange={(event) => {
            setQuery(event.target.value);
            setHighlight(-1);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
        />
        {query && (
          <button
            type="button"
            className="store-search-clear"
            aria-label={t("search.clear")}
            onClick={() => {
              setQuery("");
              setHighlight(-1);
              input.current?.focus();
            }}
          >
            <FiX size={16} aria-hidden="true" />
          </button>
        )}
        <button type="submit" className="store-search-submit" aria-label={t("search.button")}>
          <FiSearch size={18} aria-hidden="true" className="store-search-submit-icon" />
          <span>{t("search.button")}</span>
        </button>
      </form>

      {open && (
        <div className="store-search-panel">
          <div className="store-search-options" id={listId} role="listbox" aria-label={t("search.title")}>
            {categoryMatches.length > 0 && (
              <>
                <p className="store-search-heading">
                  <FiGrid size={14} aria-hidden="true" />
                  {t("category.categories")}
                </p>
                <div className="store-search-chips is-categories">
                  {categoryMatches.map((category, index) => (
                    <Link key={category.id} href={category.href} role="option"
                      id={`${listId}-${index}`} aria-selected={highlight === index}
                      onClick={() => { setOpen(false); setHighlight(-1); }}>
                      <bdi>{category.label}</bdi><FiChevronRight size={15} aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              </>
            )}
            {productMatches.length > 0 && (
              <p className="store-search-heading">
                <FiShoppingBag size={15} aria-hidden="true" />
                {trimmed ? t("search.products") : t("category.sortPopular")}
              </p>
            )}
            {!productMatches.length && (loading || suggestions.failed || !categoryMatches.length) && (
              <p className="store-search-status" role="status">
                {loading ? t("common.loading") : suggestions.failed ? t("common.errorLoad") : t("search.empty")}
              </p>
            )}
            {productMatches.map((product, index) => (
              <Link
                key={product.id}
                id={`${listId}-${index + categoryMatches.length}`}
                href={product.href ?? "/store/product"}
                role="option"
                aria-selected={index + categoryMatches.length === highlight}
                className={`store-search-item${index + categoryMatches.length === highlight ? " is-active" : ""}`}
                onClick={() => { setOpen(false); setHighlight(-1); }}
              >
                <span className="store-search-thumb">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={resolveProductImage(product)} alt="" />
                </span>
                <span className="store-search-name">{localize(product.name, product)}</span>
                <span className="store-search-price">
                  {formatPrice(product.price)}
                  {product.originalPrice !== undefined && product.originalPrice > product.price && (
                    <s className="store-previous-price">{formatPrice(product.originalPrice)}</s>
                  )}
                </span>
              </Link>
            ))}
          </div>
          <Link className="store-search-all"
            href={trimmed ? `/store/search?q=${encodeURIComponent(trimmed)}` : "/store/category"}
            onClick={() => { setOpen(false); setHighlight(-1); }}>
            {trimmed ? t("search.seeAll") : t("category.allProducts")}
            <FiArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
};

function ResultsSearchBox() {
  const params = useSearchParams();
  const query = params?.get("q")?.trim() ?? "";
  return <SearchBox key={query} initialQuery={query} />;
}

export default function HeaderSearch() {
  const pathname = usePathname();
  if (pathname !== "/store/search") return <SearchBox />;
  return (
    <Suspense fallback={<SearchBox />}>
      <ResultsSearchBox />
    </Suspense>
  );
}
