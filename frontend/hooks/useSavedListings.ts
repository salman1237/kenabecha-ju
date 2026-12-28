"use client";

import { useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { getSavedIds, toggleSaved } from "@/lib/api/dashboard";

/** One list for all cards of a page, so that they need one request together. */
const NONE: ReadonlySet<string> = new Set();
let ids = NONE;
let owner: string | undefined;
const busy = new Set<string>();
const listeners = new Set<() => void>();

function change(next: ReadonlySet<string>) {
  ids = next;
  listeners.forEach((tell) => tell());
}
function put(id: string, saved: boolean) {
  const next = new Set(ids);
  if (saved) next.add(id);
  else next.delete(id);
  change(next);
}
function subscribe(tell: () => void) {
  listeners.add(tell);
  return () => void listeners.delete(tell);
}

/** What the signed-in person has saved, and the way to change it. */
export function useSavedListings() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const saved = useSyncExternalStore(subscribe, () => ids, () => NONE);

  useEffect(() => {
    if (owner === user?.id) return;
    owner = user?.id;
    change(NONE);
    if (!user) return;
    getSavedIds()
      .then((list) => owner === user.id && change(new Set(list)))
      .catch(() => {}); // The bookmarks stay empty; saving still works.
  }, [user]);

  /** Shows the change at once and takes it back when the server refuses. A second press while the first is still on
   *  its way counts too: the server can only switch, so it is asked again until it has what the person wants. */
  const toggle = async (id: string) => {
    let known = ids.has(id);
    put(id, !known);
    if (busy.has(id)) return;
    busy.add(id);
    try {
      while (ids.has(id) !== known) known = (await toggleSaved(id)).saved;
    } catch {
      put(id, known);
      toast.error(t.listing.saveFailed);
    } finally {
      busy.delete(id);
    }
  };

  return { saved, toggle };
}
