"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useState } from "react";

import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  LOCALE_COOKIE_MAX_AGE,
  type Locale,
} from "@/lib/i18n/config";
import {
  formatCampusTime,
  formatCount,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatDay,
  formatNumber,
  formatPlainNumber,
  formatPriceLocalized,
  formatRating,
  formatRelativeTime,
  formatShortDate,
  formatTime,
} from "@/lib/i18n/format";
import { MESSAGES } from "@/messages";
import type { Translations } from "@/messages/en";

interface LanguageContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: Translations;
  /** Formatters already bound to the active locale, so callers never have to
   *  thread `locale` through by hand — the commonest source of a stray
   *  English numeral on an otherwise Bangla page. */
  fmt: {
    number: (value: number) => string;
    /** A number with its word, from `t.counts`: "1 listing", "11 listings". */
    count: (value: number, text: string) => string;
    rating: (value: number) => string;
    plainNumber: (value: number) => string;
    currency: (value: number | string) => string;
    date: (iso: string) => string;
    /** Without the year, for a day that comes without a time. */
    shortDate: (day: string) => string;
    dateTime: (iso: string) => string;
    campusTime: (iso: string) => string;
    relativeTime: (iso: string) => string;
    time: (iso: string) => string;
    /** Today, Yesterday, Monday, then the date. */
    day: (iso: string) => string;
    price: (
      price: string | null,
      priceType: "fixed" | "negotiable" | "free",
      unit?: string | null
    ) => string;
  };
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export function LanguageProvider({
  children,
  initialLocale = DEFAULT_LOCALE,
}: {
  children: React.ReactNode;
  /** Read from the cookie by the root layout on the server. Passing it in —
   *  rather than reading localStorage in a state initializer — is what keeps
   *  the server and client first renders identical. The previous version did
   *  the latter and failed hydration outright whenever Bangla was selected. */
  initialLocale?: Locale;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  const setLocale = useCallback(
    (next: Locale) => {
      setLocaleState(next);
      document.cookie = `${LOCALE_COOKIE}=${next};path=/;max-age=${LOCALE_COOKIE_MAX_AGE};samesite=lax`;
      // Screen readers and the Bangla type styles go by this.
      document.documentElement.lang = next;
      // For the parts that are rendered on the server.
      router.refresh();
    },
    [router],
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      locale,
      setLocale,
      t: MESSAGES[locale],
      fmt: {
        number: (v) => formatNumber(v, locale),
        count: (v, text) => formatCount(v, text, locale),
        rating: (v) => formatRating(v, locale),
        plainNumber: (v) => formatPlainNumber(v, locale),
        currency: (v) => formatCurrency(v, locale),
        date: (iso) => formatDate(iso, locale),
        shortDate: (day) => formatShortDate(day, locale),
        dateTime: (iso) => formatDateTime(iso, locale),
        campusTime: (iso) => formatCampusTime(iso, locale),
        relativeTime: (iso) => formatRelativeTime(iso, locale),
        time: (iso) => formatTime(iso, locale),
        day: (iso) => formatDay(iso, locale),
        price: (price, priceType, unit) =>
          formatPriceLocalized(price, priceType, locale, MESSAGES[locale].common, unit),
      },
    }),
    [locale, setLocale]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
