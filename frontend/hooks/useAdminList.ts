"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useDebounce } from "@/hooks/useDebounce";
import type { Ask, Sort } from "@/lib/api/admin";
import type { Page } from "@/types/api";

/**
 * A long list of the admin panel, newest first, a part at a time. Only the server searches and puts in order: what is
 * loaded here is never all of it. `fetchPage` must keep its identity: a new one starts the list again.
 */
export function useAdminList<T extends { id: string }>(fetchPage: (ask: Ask) => Promise<Page<T>>) {
  const [query, setQuery] = useState("");
  const q = useDebounce(query, 250).trim();
  const [sort, setSort] = useState<Sort>();
  const [state, setState] = useState<{ rows: T[]; total: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  /** Only the answer to the last question counts. */
  const asked = useRef(0);

  const fetchFrom = useCallback((offset: number) => fetchPage({ offset, q, sort }), [fetchPage, q, sort]);

  const load = useCallback(() => {
    const turn = ++asked.current;
    fetchFrom(0).then(
      (page) => {
        if (turn !== asked.current) return;
        setState({ rows: page.items, total: page.total });
        setFailed(false);
      },
      () => turn === asked.current && setFailed(true),
    );
  }, [fetchFrom]);
  useEffect(load, [load]);

  const more = async () => {
    if (!state) return;
    const turn = asked.current;
    setLoadingMore(true);
    try {
      const page = await fetchFrom(state.rows.length);
      if (turn !== asked.current) return;
      const known = new Set(state.rows.map((row) => row.id));
      setState({ rows: [...state.rows, ...page.items.filter((row) => !known.has(row.id))], total: page.total });
    } catch {
      // The button stays, so the person can press it again.
    } finally {
      setLoadingMore(false);
    }
  };

  /** All rows that fit the search and the filter, for a file. The ones on the screen stay as they are. */
  const everything = async () => {
    const found = new Map<string, T>();
    for (let offset = 0; ; ) {
      const page = await fetchFrom(offset);
      page.items.forEach((row) => found.set(row.id, row));
      offset += page.items.length;
      if (!page.items.length || offset >= page.total) return [...found.values()];
    }
  };

  /** Puts the server's new version of a row in place of the old one. */
  const patch = (next: T) =>
    setState((now) => now && { ...now, rows: now.rows.map((row) => (row.id === next.id ? next : row)) });

  return {
    rows: state?.rows ?? null,
    total: state?.total ?? 0,
    failed,
    load,
    more,
    loadingMore,
    everything,
    patch,
    search: { value: query, onChange: setQuery },
    sort,
    onSort: setSort,
  };
}
