"use client";

import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/context/AuthContext";
import { getMyListings } from "@/lib/api/listings";
import { getMyShops } from "@/lib/api/shops";
import type { Listing, Shop } from "@/types/api";

/** Everything a person sells, their own things and the goods of every shop they run, newest first. */
export function useMyListings() {
  const { user } = useAuth();
  const userId = user?.id;
  const [state, setState] = useState<{ listings: Listing[]; shops: Shop[] } | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    if (!userId) return;
    Promise.all([getMyListings(), getMyShops()])
      .then(async ([own, shops]) => {
        const goods = await Promise.all(shops.map((shop) => getMyListings(shop.id)));
        const listings = [...own, ...goods.flat()].sort((a, b) => b.created_at.localeCompare(a.created_at));
        setState({ listings, shops });
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, [userId]);
  useEffect(load, [load]);

  /** Puts the server's new version of some listings in place of the old one. */
  const patch = (updated: Listing[]) => {
    const byId = new Map(updated.map((l) => [l.id, l]));
    setState((now) => now && { ...now, listings: now.listings.map((l) => byId.get(l.id) ?? l) });
  };
  const drop = (id: string) =>
    setState((now) => now && { ...now, listings: now.listings.filter((l) => l.id !== id) });

  return { listings: state?.listings ?? null, shops: state?.shops ?? [], failed, load, patch, drop };
}
