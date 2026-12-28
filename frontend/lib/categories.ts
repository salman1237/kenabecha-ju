import type { Translations } from "@/messages/en";

/**
 * The categories that the site ships with have a Bangla name. One that an admin adds or renames shows the name
 * they typed, in both languages.
 */
export function categoryName(name: string, t: Translations): string {
  return (t.categoryNames as Record<string, string>)[name] ?? name;
}
