"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { Page } from "@/types/api";

/**
 * A long list of the admin panel, newest first, a part at a time. `fetchPage` must keep its identity: a new one starts
 * the list again.
 */
export function useAdminList<T extends { id: string }>(fetchPage: (offset: number) => Promise<Page<T>>) {
  const [state, setState] = useState<{ rows: T[]; total: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  /** Only the answer to the last question counts. */
  const asked = useRef(0);

  const load = useCallback(() => {
    const turn = ++asked.current;
    fetchPage(0).then(
      (page) => {
        if (turn !== asked.current) return;
        setState({ rows: page.items, total: page.total });
        setFailed(false);
      },
      () => turn === asked.current && setFailed(true),
    );
  }, [fetchPage]);
  useEffect(load, [load]);

  const more = async () => {
    if (!state) return;
    const turn = asked.current;
    setLoadingMore(true);
    try {
      const page = await fetchPage(state.rows.length);
      if (turn !== asked.current) return;
      const known = new Set(state.rows.map((row) => row.id));
      setState({ rows: [...state.rows, ...page.items.filter((row) => !known.has(row.id))], total: page.total });
    } catch {
      // The button stays, so the person can press it again.
    } finally {
      setLoadingMore(false);
    }
  };

  /** Puts the server's new version of a row in place of the old one. */
  const patch = (next: T) =>
    setState((now) => now && { ...now, rows: now.rows.map((row) => (row.id === next.id ? next : row)) });

  return { rows: state?.rows ?? null, total: state?.total ?? 0, failed, load, more, loadingMore, patch };
}
