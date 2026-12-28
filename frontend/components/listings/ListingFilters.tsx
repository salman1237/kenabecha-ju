"use client";

import { useId, useState } from "react";

import { CategoryIcon } from "@/components/categories/CategoryIcon";
import { Choice } from "@/components/ui/checkbox";
import { Chip } from "@/components/ui/chip";
import { Slider } from "@/components/ui/slider";
import { useLanguage } from "@/context/LanguageContext";
import { CONDITIONS, positionOf, priceAt, type BrowseState } from "@/lib/browse";
import { categoryName } from "@/lib/categories";
import type { Category, Tag } from "@/types/api";

/** Beside the results on a wide screen, in a sheet on a phone. Every change counts at once. */
export function ListingFilters({
  state,
  onChange,
  total,
  categories,
  tags,
}: {
  state: BrowseState;
  onChange: (part: Partial<BrowseState>) => void;
  total: number | null;
  categories: Category[];
  tags: Tag[];
}) {
  const { t, fmt } = useLanguage();
  const id = useId();
  // Where the knobs are while they move. The search starts when they are let go.
  const [moving, setMoving] = useState<number[] | null>(null);
  const [low, high] = moving ?? [positionOf(state.minPrice), positionOf(state.maxPrice)];
  const say = (position: number) => fmt.currency(priceAt(position)) + (position === 100 ? "+" : "");

  const toggleTag = (name: string) =>
    onChange({ tags: state.tags.includes(name) ? state.tags.filter((tag) => tag !== name) : [...state.tags, name] });

  return (
    <div className="[&>section+section]:mt-[22px] [&>section+section]:border-t [&>section+section]:border-line [&>section+section]:pt-5">
      <section aria-labelledby={`${id}-category`}>
        <h2 id={`${id}-category`} className="t-h4 mb-2">
          {t.browse.category}
        </h2>
        <CategoryButton pressed={!state.category} count={total} onClick={() => onChange({ category: "" })}>
          {t.browse.allCategories}
        </CategoryButton>
        {categories.map((category) => {
          const child = category.children.find((c) => c.slug === state.category);
          const on = !!child || state.category === category.slug;
          return (
            <div key={category.id}>
              <CategoryButton
                pressed={on}
                count={category.listing_count}
                onClick={() => onChange({ category: category.slug })}
              >
                <CategoryIcon
                  icon={category.icon}
                  slug={category.slug}
                  className="size-[26px] rounded-lg in-aria-pressed:bg-white in-aria-pressed:shadow-[0_0_0_3px_#fff] in-aria-pressed:**:data-open:stroke-[#16302a]!"
                />
                {categoryName(category.name, t)}
              </CategoryButton>
              {on && category.children.length > 0 && (
                <div className="flex animate-popin flex-wrap gap-1.5 pt-2 pb-2.5 pl-3">
                  {category.children.map((c) => (
                    <Chip
                      key={c.id}
                      pressed={c === child}
                      onClick={() => onChange({ category: c === child ? category.slug : c.slug })}
                      className="px-[13px] text-sm"
                    >
                      {categoryName(c.name, t)}
                    </Chip>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </section>

      <section aria-labelledby={`${id}-price`}>
        <h2 id={`${id}-price`} className="t-h4 mb-2">
          {t.browse.priceRange}
        </h2>
        <Slider
          labels={[t.browse.minPrice, t.browse.maxPrice]}
          say={say}
          value={[low, high]}
          minStepsBetweenValues={4}
          onValueChange={(next) => setMoving([...(next as number[])])}
          onValueCommitted={(next) => {
            const [from, to] = next as number[];
            setMoving(null);
            onChange({ minPrice: priceAt(from), maxPrice: to === 100 ? null : priceAt(to) });
          }}
        />
        <p className="t-num flex justify-between font-semibold" aria-hidden="true">
          <span>{say(low)}</span>
          <span>{say(high)}</span>
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {[500, 2000].map((limit) => {
            const on = !state.minPrice && state.maxPrice === limit;
            return (
              <Chip key={limit} pressed={on} onClick={() => onChange({ minPrice: 0, maxPrice: on ? null : limit })}>
                {t.browse.under.replace("{price}", fmt.currency(limit))}
              </Chip>
            );
          })}
        </div>
      </section>

      <section role="radiogroup" aria-labelledby={`${id}-condition`}>
        <h2 id={`${id}-condition`} className="t-h4 mb-2">
          {t.common.condition}
        </h2>
        {(["", ...CONDITIONS] as const).map((condition) => (
          <Choice
            key={condition}
            type="radio"
            name={`${id}-condition`}
            checked={state.condition === condition}
            onChange={() => onChange({ condition })}
          >
            {condition ? t.conditions[condition] : t.browse.anyCondition}
          </Choice>
        ))}
      </section>

      {tags.length > 0 && (
        <section aria-labelledby={`${id}-tags`}>
          <h2 id={`${id}-tags`} className="t-h4 mb-2">
            {t.browse.popularTags}
          </h2>
          <div className="flex flex-wrap gap-2">
            {/* A tag from the address that is not popular still has to be there, to be taken off again. */}
            {[...new Set([...tags.map((tag) => tag.name.toLowerCase()), ...state.tags])].map((name) => (
              <Chip key={name} pressed={state.tags.includes(name)} onClick={() => toggleTag(name)}>
                {name}
              </Chip>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function CategoryButton({
  pressed,
  count,
  onClick,
  children,
}: {
  pressed: boolean;
  count: number | null;
  onClick: () => void;
  children: React.ReactNode;
}) {
  const { fmt } = useLanguage();
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className="flex min-h-11 w-full items-center gap-2.5 rounded-md px-3 pt-0.5 text-left font-medium transition-colors hover:bg-sunk aria-pressed:bg-ink aria-pressed:text-page"
    >
      {children}
      {count !== null && <span className="t-num ml-auto text-sm font-normal opacity-85">{fmt.number(count)}</span>}
    </button>
  );
}
