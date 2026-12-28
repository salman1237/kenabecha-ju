import type { Locale } from "@/lib/i18n/config";

import { bn } from "./bn";
import { en, type Translations } from "./en";

export const MESSAGES: Record<Locale, Translations> = { en, bn };
