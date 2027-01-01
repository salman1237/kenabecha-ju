"use client";

import { useSearchParams } from "next/navigation";

/** Filters that live in the address, so that a link can open a list with them and the way back finds them again. */
export function useAddress() {
  const params = useSearchParams();
  const put = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    window.history.replaceState(null, "", next.size ? `?${next}` : window.location.pathname);
  };
  /** The value of a filter, or nothing when somebody wrote one that does not exist. */
  const pick = <T extends string>(key: string, known: readonly T[]): T | "" =>
    known.find((value) => value === params.get(key)) ?? "";
  return { params, put, pick };
}
