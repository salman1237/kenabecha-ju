import { ApiError } from "@/lib/api/client";
import type { Locale } from "@/lib/i18n/config";
import { formatPlainNumber } from "@/lib/i18n/format";
import type { Translations } from "@/messages/en";

/**
 * Turns whatever `apiFetch` threw into a message in the user's language.
 *
 * Falls through, so nothing ever renders blank:
 *   1. a known `code` → the translated string, with the numbers of `params`
 *   2. the server broke → the translated apology, its own words help nobody
 *   3. an unknown code, or none at all → the server's own English `detail`,
 *      which is still more specific than a generic apology
 *   4. a non-API failure (offline, DNS, CORS) → the translated network error
 */
export function translateApiError(error: unknown, t: Translations): string {
  if (error instanceof ApiError) {
    if (error.code && error.code in t.errors) {
      const text = t.errors[error.code as keyof Translations["errors"]];
      return text.replace(/\{(\w+)\}/g, (whole, name) => {
        const value = error.params?.[name];
        return value === undefined ? whole : formatPlainNumber(value, document.documentElement.lang as Locale);
      });
    }
    if (error.status === 413) return t.errors.file_too_large;
    if (error.status >= 500) return t.errors.generic;
    if (error.message) return error.message;
    return t.errors.generic;
  }
  if (error instanceof TypeError) return t.errors.network;
  return t.errors.generic;
}

/** The same for one of several things done at once. */
export function translateFailure({ reason, code }: { reason: string; code?: string }, t: Translations): string {
  return translateApiError(new ApiError(400, reason, code), t);
}
