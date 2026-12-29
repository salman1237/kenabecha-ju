import type { Locale } from "@/lib/i18n/config";

/** `bn-BD` renders Bengali numerals (০১২৩৪৫৬৭৮৯) and the Bangla month and
 *  weekday names; plain `bn` does not reliably do the former across engines. */
const INTL_LOCALE: Record<Locale, string> = {
  en: "en-US",
  bn: "bn-BD",
};

export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(INTL_LOCALE[locale]).format(value);
}

/** The average of ratings, always with one decimal: 4.8, 5.0. */
export function formatRating(value: number, locale: Locale): string {
  const oneDecimal = { minimumFractionDigits: 1, maximumFractionDigits: 1 };
  return new Intl.NumberFormat(INTL_LOCALE[locale], oneDecimal).format(value);
}

/** "1 listing", "11 listings". The text holds both forms, "{n} listing|{n} listings". Bangla needs only one. */
export function formatCount(value: number, text: string, locale: Locale): string {
  const [one, many = one] = text.split("|");
  return (value === 1 ? one : many).replace("{n}", formatNumber(value, locale));
}

/** Years, IDs and similar bare numbers: localised digits but no thousands
 *  separator. Plain formatNumber turns 2026 into "2,026" / "২,০২৬", which
 *  reads as a quantity rather than a year. */
export function formatPlainNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(INTL_LOCALE[locale], { useGrouping: false }).format(value);
}

/** Money, with the Taka sign kept on the left in both languages — that's how
 *  prices are written on campus regardless of which language is being spoken. */
export function formatCurrency(value: number | string, locale: Locale): string {
  return `৳${formatNumber(Number(value), locale)}`;
}

export function formatDate(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleDateString(INTL_LOCALE[locale], {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** "28 Dec", for a day without a time ("2026-12-28"), which means the same day everywhere. */
export function formatShortDate(day: string, locale: Locale): string {
  return new Date(day).toLocaleDateString(INTL_LOCALE[locale], { month: "short", day: "numeric", timeZone: "UTC" });
}

export function formatDateTime(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleString(INTL_LOCALE[locale], {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/** "Fri, Jan 1, 2027, 10:00 AM" on campus, wherever the reader is. */
export function formatCampusTime(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleString(INTL_LOCALE[locale], {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Dhaka",
  });
}

/** The hour at which each part of the Bangla day begins. */
const BANGLA_DAY = [
  [20, "রাত"],
  [18, "সন্ধ্যা"],
  [15, "বিকাল"],
  [12, "দুপুর"],
  [6, "সকাল"],
  [4, "ভোর"],
  [0, "রাত"],
] as const;

/** "4:12 PM", and in Bangla with the part of the day in front: "বিকাল ৪:১২". */
export function formatTime(iso: string, locale: Locale): string {
  const date = new Date(iso);
  const time = date.toLocaleTimeString(INTL_LOCALE[locale], { hour: "numeric", minute: "2-digit" });
  if (locale === "en") return time;
  const [, part] = BANGLA_DAY.find(([from]) => date.getHours() >= from)!;
  return `${part} ${time.replace(/\s*[AP]M/i, "")}`;
}

/** The day above a group of messages: Today, Yesterday, Monday, then the date. */
export function formatDay(iso: string, locale: Locale): string {
  const midnight = (date: Date) => new Date(date).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(new Date()) - midnight(new Date(iso))) / 86_400_000);
  if (days < 0 || days > 6) return formatDate(iso, locale);
  if (days > 1) return new Date(iso).toLocaleDateString(INTL_LOCALE[locale], { weekday: "long" });
  const word = new Intl.RelativeTimeFormat(INTL_LOCALE[locale], { numeric: "auto" }).format(-days, "day");
  return word.charAt(0).toUpperCase() + word.slice(1);
}

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

/** "3 days ago" / "৩ দিন আগে". Intl.RelativeTimeFormat handles the grammar
 *  and the numerals, which is why this isn't hand-rolled per language. */
export function formatRelativeTime(iso: string, locale: Locale): string {
  const seconds = (Date.now() - new Date(iso).getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(INTL_LOCALE[locale], { numeric: "auto" });

  for (const [unit, secondsPerUnit] of RELATIVE_UNITS) {
    if (Math.abs(seconds) >= secondsPerUnit) {
      return rtf.format(-Math.round(seconds / secondsPerUnit), unit);
    }
  }
  return rtf.format(-Math.round(seconds), "second");
}

/**
 * Price as shown on a listing. The words for "free" and "negotiable" come from
 * the caller's translations.
 */
export function formatPriceLocalized(
  price: string | null,
  priceType: "fixed" | "negotiable" | "free",
  locale: Locale,
  labels: { free: string; negotiable: string },
  unit?: string | null
): string {
  if (priceType === "free") return labels.free;
  if (price === null) return "";
  let amount = formatCurrency(price, locale);
  if (unit) amount += `/${unit}`;
  return priceType === "negotiable" ? `${amount} (${labels.negotiable})` : amount;
}
