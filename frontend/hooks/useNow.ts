"use client";

import { useEffect, useEffectEvent, useState } from "react";

import { getAdminNow } from "@/lib/api/admin";
import type { AdminNow } from "@/types/api";

const EVERY_MS = 20_000;

/**
 * What is going on, asked for again and again while somebody looks. A hidden tab asks nothing, and at once when it is
 * looked at again. `onChange` hears when a number is not what it was.
 */
export function useNow(onChange: () => void) {
  const [now, setNow] = useState<AdminNow | null>(null);
  const [failed, setFailed] = useState(false);
  const heard = useEffectEvent((next: AdminNow) => {
    const numbers = ({ today, waiting }: AdminNow) => JSON.stringify([today, waiting]);
    if (now && numbers(now) !== numbers(next)) onChange();
    setNow(next);
    setFailed(false);
  });

  useEffect(() => {
    let here = true;
    const ask = () => {
      if (document.hidden) return;
      getAdminNow().then(
        (next) => here && heard(next),
        () => here && setFailed(true),
      );
    };
    ask();
    const timer = setInterval(ask, EVERY_MS);
    document.addEventListener("visibilitychange", ask);
    return () => {
      here = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ask);
    };
  }, []);

  return { now, failed };
}
