import { cookies } from "next/headers";

import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, type Locale } from "@/lib/i18n/config";
import { MESSAGES } from "@/messages";

/** The language of the visitor, for what is rendered on the server. In the browser use `useLanguage()`. */
export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export async function getTexts() {
  const locale = await getLocale();
  return { locale, t: MESSAGES[locale] };
}
