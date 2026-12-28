import { useRef, useState } from "react";

import { getSearchSuggestions } from "@/lib/api/listings";

/** Suggestions while somebody types: from two letters on, after a short pause, and never an old answer over a new one. */
export function useSearchSuggestions() {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(0);

  const ask = (text: string) => {
    clearTimeout(timer.current);
    const id = ++latest.current;
    if (text.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    timer.current = setTimeout(() => {
      getSearchSuggestions(text.trim())
        .then((found) => id === latest.current && setSuggestions(found))
        .catch(() => {});
    }, 300);
  };

  return { suggestions, ask, clear: () => ask("") };
}
