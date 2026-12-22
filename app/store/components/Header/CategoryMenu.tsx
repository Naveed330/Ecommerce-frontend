"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { FiArrowRight, FiChevronRight, FiGrid, FiMenu, FiSearch, FiX } from "react-icons/fi";
import type { AppDispatch, RootState } from "@/app/redux/store";
import { getPublicCategory, type PublicCategories } from "@/app/redux/slices/publicCategory";
import { useLocale } from "@/app/store/locale/LocaleContext";
import "./CategoryMenu.css";

export default function CategoryMenu({ categories }: { categories: PublicCategories[] }) {
  const { t, localize, dir } = useLocale();
  const pathname = usePathname();
  const dispatch = useDispatch<AppDispatch>();
  const { isLoading, error } = useSelector((state: RootState) => state.publicCategory);
  const panel = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLElement>(null);
  const [query, setQuery] = useState("");
  const search = query.trim().toLowerCase();
  const close = () => panel.current?.close();
  const matches = categories.map((category) => ({
    ...category,
    label: localize(category.name, category),
  })).filter(({ label, name }) => [label, name].some((value) => value.toLowerCase().includes(search)));

  return (
    <>
      <button type="button" className="category-menu-toggle" aria-haspopup="dialog"
        aria-label={t("nav.allCategories")} onClick={() => panel.current?.showModal()}>
        <FiMenu size={21} />
      </button>
      <dialog ref={panel} className="category-menu" aria-labelledby="category-menu-title" dir={dir}
        onClose={() => {
          setQuery("");
          list.current?.scrollTo(0, 0);
        }} onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}>
        <div className="category-menu-body">
          <div className="category-menu-heading">
            <FiGrid size={21} aria-hidden="true" />
            <h2 id="category-menu-title">{t("nav.allCategories")}</h2>
            <button type="button" onClick={close} aria-label={t("checkout.close")}><FiX size={21} /></button>
          </div>
          <div className="category-menu-search">
            <FiSearch size={18} aria-hidden="true" />
            <input ref={input} type="search" value={query} placeholder={t("nav.findCategory")}
              aria-label={t("nav.findCategory")} onChange={(event) => {
                setQuery(event.target.value);
                list.current?.scrollTo(0, 0);
              }} />
            {query && (
              <button type="button" aria-label={t("search.clear")} onClick={() => {
                setQuery("");
                input.current?.focus();
              }}><FiX size={18} /></button>
            )}
          </div>
          <nav ref={list} aria-label={t("nav.allCategories")} className="category-menu-list">
            {matches.map(({ _id, slug, label, imageUrl }) => {
              const href = `/store/category/${slug}`;
              return (
                <Link key={_id} href={href} onClick={close} aria-current={pathname === href ? "page" : undefined}>
                  <span className="category-menu-thumb" aria-hidden="true">
                    {label.slice(0, 1)}
                    {imageUrl && <Image key={imageUrl} src={imageUrl} width={76} height={64} alt="" unoptimized
                      onError={(event) => { event.currentTarget.hidden = true; }} />}
                  </span>
                  <bdi>{label}</bdi>
                  <FiChevronRight size={18} aria-hidden="true" />
                </Link>
              );
            })}
            {!matches.length && (
              <div role="status">
                <FiSearch size={24} aria-hidden="true" />
                {isLoading ? t("common.loading") : error && !categories.length ? (
                  <button type="button" onClick={() => dispatch(getPublicCategory())}>{t("common.retry")}</button>
                ) : t("nav.noCategories")}
              </div>
            )}
          </nav>
          <Link className="category-menu-all" href="/store/category" onClick={close}>
            {t("category.allProducts")}<FiArrowRight size={19} aria-hidden="true" />
          </Link>
        </div>
      </dialog>
    </>
  );
}
