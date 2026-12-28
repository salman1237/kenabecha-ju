"use client";

import { ArrowRight, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { useLanguage } from "@/context/LanguageContext";
import { useSearchSuggestions } from "@/hooks/useSearchSuggestions";
import { cn } from "@/lib/utils";

/** The search of the site. `large` is the one on the home page, on dark green and with a button of its own. */
export function SearchBox({
  large = false,
  placeholder,
  buttonLabel,
  defaultValue = "",
  className,
}: {
  large?: boolean;
  placeholder?: string;
  buttonLabel?: string;
  defaultValue?: string;
  className?: string;
}) {
  const router = useRouter();
  const { t } = useLanguage();
  const listId = useId();
  const [query, setQuery] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [marked, setMarked] = useState(-1);
  const { suggestions, ask } = useSearchSuggestions();
  const showing = open && suggestions.length > 0;

  const go = (text: string) => {
    setQuery(text);
    setOpen(false);
    setMarked(-1);
    router.push(text.trim() ? `/listings?q=${encodeURIComponent(text.trim())}` : "/listings");
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") setOpen(false);
    if (!showing || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    e.preventDefault();
    const step = e.key === "ArrowDown" ? 1 : -1;
    // -1 is the field itself, so the arrows also lead back to what was typed.
    setMarked((m) => ((m + 1 + step + suggestions.length + 1) % (suggestions.length + 1)) - 1);
  };

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        go(marked >= 0 && showing ? suggestions[marked] : query);
      }}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
      className={cn("relative min-w-0", className)}
    >
      <div
        className={
          large
            ? "flex rounded-[18px] bg-surface p-[5px] has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-3 has-[input:focus-visible]:outline-pollen md:rounded-[20px] md:p-[7px]"
            : undefined
        }
      >
        <Search
          className={cn(
            "pointer-events-none absolute top-1/2 left-4 z-1 -translate-y-1/2 text-ink2",
            large ? "size-[22px] md:left-[23px]" : "size-5",
          )}
          aria-hidden="true"
        />
        <input
          type="search"
          name="q"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setMarked(-1);
            ask(e.target.value);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={placeholder ?? t.nav.searchPlaceholder}
          aria-label={t.nav.searchLabel}
          role="combobox"
          aria-expanded={showing}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={marked >= 0 ? `${listId}-${marked}` : undefined}
          autoComplete="off"
          enterKeyHint="search"
          className={cn(
            "w-full min-w-0 truncate rounded-lg border-[1.5px] border-transparent text-ink transition-[border-color] [&::-webkit-search-cancel-button]:hidden",
            large
              ? "h-[52px] flex-1 bg-transparent pt-0.5 pr-2 pl-[42px] outline-none md:h-14 md:pl-[50px] md:text-lg"
              : "h-12 bg-sunk pt-[3px] pr-3 pl-[46px] hover:border-ctl",
          )}
        />
        {large && (
          <Button
            type="submit"
            aria-label={buttonLabel ?? t.common.search}
            className="size-[52px] rounded-lg px-0 focus-visible:outline-offset-[-6px] focus-visible:outline-white md:h-14 md:w-auto md:px-5"
          >
            <span className="max-md:hidden">{buttonLabel ?? t.common.search}</span>
            <ArrowRight className="size-6 md:hidden" aria-hidden="true" />
          </Button>
        )}
      </div>
      <ul
        id={listId}
        role="listbox"
        aria-label={t.nav.suggestions}
        hidden={!showing}
        className="absolute inset-x-0 top-full z-50 mt-2 animate-popin overflow-hidden rounded-[20px] border border-line bg-surface p-2 text-left text-ink shadow-float"
      >
        {suggestions.map((text, i) => (
          <li
            key={text}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === marked}
            // mousedown, because a click comes after the field has lost its focus and closed the list.
            onMouseDown={(e) => {
              e.preventDefault();
              go(text);
            }}
            className="flex min-h-[46px] cursor-pointer items-center gap-3 rounded-[13px] px-3 pt-0.5 hover:bg-sunk aria-selected:bg-sunk"
          >
            <Search className="-mt-0.5 size-[18px] shrink-0 text-ink2" aria-hidden="true" />
            <span className="truncate">{text}</span>
          </li>
        ))}
      </ul>
    </form>
  );
}
