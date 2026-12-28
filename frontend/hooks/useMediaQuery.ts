import { useSyncExternalStore } from "react";

/** Whether a media query matches. `false` on the server, so use it for behaviour. For looks there is CSS. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Where the bar at the bottom takes over (`md` in globals.css). */
export const usePhone = () => useMediaQuery("(max-width: 820px)");
