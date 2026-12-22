"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { translations, type TranslationKey } from "./translations";
import { pickArabicField, pickEnglishField, translateGlossary } from "./dynamicText";

export type { TranslationKey } from "./translations";

export type Language = "en" | "ar";
export type Currency = "AED" | "USD";
export type Direction = "ltr" | "rtl";

// Fixed AED peg (1 USD ≈ 3.6725 AED) used to convert the base AED prices stored across the app.
const AED_PER_USD = 3.6725;

const CURRENCY_LOCALE: Record<Currency, string> = {
    AED: "en-AE",
    USD: "en-US",
};

// Arabic currency symbols ("د.إ.‏") with Western digits, matching Gulf retail sites.
const ARABIC_NUMBER_LOCALE = "ar-AE-u-nu-latn";

interface LocaleContextValue {
    language: Language;
    currency: Currency;
    dir: Direction;
    setLanguage: (language: Language) => void;
    setCurrency: (currency: Currency) => void;
    /** Translates a dictionary key, optionally interpolating `{token}` placeholders. */
    t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
    /** Converts/formats a base-AED amount into the currently selected currency. */
    formatPrice: (amountInAed: number) => string;
    /** Converts a base-AED amount into the currently selected currency as a plain number. */
    convertPrice: (amountInAed: number) => number;
    /**
     * Localizes dynamic (API/CMS/catalog) text. In Arabic it prefers an Arabic field on
     * `source` (e.g. nameAr, name_ar, translations.ar.name), then the built-in glossary.
     */
    localize: (text: string | undefined, source?: object | null, field?: string) => string;
}

const LocaleContext = createContext<LocaleContextValue | undefined>(undefined);

const LANGUAGE_STORAGE_KEY = "oudwood.language";
const CURRENCY_STORAGE_KEY = "oudwood.currency";

export function LocaleProvider({ children }: { children: React.ReactNode }) {
    const [language, setLanguageState] = useState<Language>("en");
    const [currency, setCurrencyState] = useState<Currency>("AED");

    // Hydrate the saved preference once on mount (avoids SSR/client mismatch).
    useEffect(() => {
        const savedLanguage = window.localStorage.getItem(LANGUAGE_STORAGE_KEY) as Language | null;
        const savedCurrency = window.localStorage.getItem(CURRENCY_STORAGE_KEY) as Currency | null;
        if (savedLanguage === "en" || savedLanguage === "ar") setLanguageState(savedLanguage);
        if (savedCurrency === "AED" || savedCurrency === "USD") setCurrencyState(savedCurrency);
    }, []);

    const dir: Direction = language === "ar" ? "rtl" : "ltr";

    useEffect(() => {
        document.documentElement.dir = dir;
        document.documentElement.lang = language;
    }, [dir, language]);

    const setLanguage = useCallback((next: Language) => {
        setLanguageState(next);
        window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    }, []);

    const setCurrency = useCallback((next: Currency) => {
        setCurrencyState(next);
        window.localStorage.setItem(CURRENCY_STORAGE_KEY, next);
    }, []);

    const convertPrice = useCallback(
        (amountInAed: number) => (currency === "USD" ? amountInAed / AED_PER_USD : amountInAed),
        [currency]
    );

    const formatPrice = useCallback(
        (amountInAed: number) => {
            const value = convertPrice(amountInAed);
            return new Intl.NumberFormat(language === "ar" ? ARABIC_NUMBER_LOCALE : CURRENCY_LOCALE[currency], {
                style: "currency",
                currency,
                minimumFractionDigits: currency === "USD" ? 2 : 0,
                maximumFractionDigits: 2,
            }).format(value);
        },
        [currency, convertPrice, language]
    );

    const localize = useCallback(
        (text: string | undefined, source?: object | null, field = "name") => {
            const record = source as Record<string, unknown> | null | undefined;
            const english = pickEnglishField(record, field) ?? text ?? "";
            if (language !== "ar") return english;
            return pickArabicField(record, field) ?? translateGlossary(english);
        },
        [language]
    );

    const t = useCallback(
        (key: TranslationKey, vars?: Record<string, string | number>) => {
            const entry = translations[key];
            let text: string = entry ? entry[language] : key;
            if (vars) {
                for (const [token, value] of Object.entries(vars)) {
                    text = text.replace(`{${token}}`, String(value));
                }
            }
            return text;
        },
        [language]
    );

    const value = useMemo<LocaleContextValue>(
        () => ({ language, currency, dir, setLanguage, setCurrency, t, formatPrice, convertPrice, localize }),
        [language, currency, dir, setLanguage, setCurrency, t, formatPrice, convertPrice, localize]
    );

    return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
    const ctx = useContext(LocaleContext);
    if (!ctx) throw new Error("useLocale must be used within a LocaleProvider");
    return ctx;
}
