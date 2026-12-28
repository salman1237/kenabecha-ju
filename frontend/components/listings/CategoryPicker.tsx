"use client";

import { CategoryIcon } from "@/components/categories/CategoryIcon";
import { Chip } from "@/components/ui/chip";
import { useLanguage } from "@/context/LanguageContext";
import { categoryName } from "@/lib/categories";
import type { Category } from "@/types/api";

/** The value for "not in the list". Never a real id, so the two cannot meet. */
export const OTHER = "other";

/** The site has a category "Other" of its own as well, with a kind or two below it. Here they are all one card. */
export const isOther = (value: string, categories: Category[] | null) => {
  const own = categories?.find((c) => c.slug === OTHER);
  return value === OTHER || (!!value && (own?.id === value || !!own?.children.some((child) => child.id === value)));
};

/** The top categories as cards, and under the chosen one the kinds it is divided into. */
export function CategoryPicker({
  categories,
  value,
  onChange,
}: {
  categories: Category[] | null;
  value: string;
  onChange: (id: string) => void;
}) {
  const { t } = useLanguage();
  if (!categories)
    return (
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4" aria-busy="true">
        {Array.from({ length: 8 }, (_, i) => (
          <span key={i} className="shimmer h-[60px] rounded-xl" />
        ))}
      </div>
    );

  const cards = [
    ...categories.filter((c) => c.slug !== OTHER),
    { id: OTHER, slug: OTHER, name: "Other", icon: null, children: [] },
  ];
  const chosen = isOther(value, categories)
    ? cards.at(-1)
    : cards.find((c) => c.id === value || c.children.some((child) => child.id === value));
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-[repeat(auto-fill,minmax(158px,1fr))]">
        {cards.map((c) => (
          <label
            key={c.id}
            className="relative flex min-h-[60px] cursor-pointer items-center gap-2.5 rounded-xl bg-surface px-3 py-2 leading-[1.2] font-[560] shadow-[inset_0_0_0_1.5px_var(--line)] transition-[box-shadow,background-color] duration-150 hover:shadow-[inset_0_0_0_1.5px_var(--ctl)] has-checked:bg-flower-soft has-checked:shadow-[inset_0_0_0_2.5px_var(--flower)] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-sky"
          >
            <input
              type="radio"
              name="category"
              value={c.id}
              checked={c === chosen}
              onChange={() => onChange(c.id)}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
            <CategoryIcon icon={c.icon} slug={c.slug} className="size-8 shrink-0" />
            <span className="min-w-0">{categoryName(c.name, t)}</span>
          </label>
        ))}
      </div>
      {!!chosen?.children.length && (
        <div role="group" aria-label={t.listingForm.subcategory} className="mt-3 flex animate-rise flex-wrap items-center gap-2">
          <span className="mr-1 text-ink2">{t.listingForm.subcategory}</span>
          {chosen.children.map((child) => (
            <Chip
              key={child.id}
              pressed={child.id === value}
              // A second press goes back to the whole category.
              onClick={() => onChange(child.id === value ? chosen.id : child.id)}
            >
              {categoryName(child.name, t)}
            </Chip>
          ))}
        </div>
      )}
    </>
  );
}
