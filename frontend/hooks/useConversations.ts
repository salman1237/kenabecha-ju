import { useSyncExternalStore } from "react";

import { useAuth } from "@/context/AuthContext";
import { getConversations } from "@/lib/api/chat";
import { wsClient } from "@/lib/ws/client";
import type { Conversation } from "@/types/api";

// One list for the whole page. The inbox shows it, the header, the phone bar and the side menus count what is new in
// it, and asking once is enough.
type State = { items: Conversation[] | null; failed: boolean };
const EMPTY: State = { items: null, failed: false };
let state = EMPTY;
let stop: (() => void) | undefined;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
}

export function reloadConversations() {
  return getConversations()
    .then((items) => set({ items, failed: false }))
    .catch(() => set({ ...state, failed: true }));
}

/** Shows a change at once, before the server is asked again. */
export function patchConversation(id: string, change: Partial<Conversation>) {
  if (!state.items) return;
  set({ ...state, items: state.items.map((c) => (c.id === id ? { ...c, ...change } : c)) });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    reloadConversations();
    stop = wsClient.on((event) => event.type !== "typing" && reloadConversations());
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      stop?.();
      state = EMPTY;
    }
  };
}

const nobody = () => () => {};
const empty = () => EMPTY;

export function useConversations(): State {
  const { user } = useAuth();
  return useSyncExternalStore(user ? subscribe : nobody, user ? () => state : empty, empty);
}

/** Unread messages in all conversations. */
export function useUnreadMessageCount(): number {
  return useConversations().items?.reduce((sum, c) => sum + c.unread_count, 0) ?? 0;
}
