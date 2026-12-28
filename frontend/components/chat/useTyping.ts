import { useCallback, useEffect, useRef, useState } from "react";

import { wsClient } from "@/lib/ws/client";

const TELL_EVERY = 2000;
const STOP_AFTER = 2500;
/** The other side may close the page in the middle of a word, and then nobody says that they stopped. */
const FORGET_AFTER = 5000;

/** Tells the other side when we write, and knows when they do. */
export function useTyping(conversationId: string) {
  const [theirs, setTheirs] = useState(false);
  const told = useRef(0);
  const stopTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const forgetTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const tell = useCallback(
    (is_typing: boolean) => wsClient.send({ type: "typing", conversation_id: conversationId, is_typing }),
    [conversationId],
  );

  const stopped = useCallback(() => {
    clearTimeout(stopTimer.current);
    if (told.current) tell(false);
    told.current = 0;
  }, [tell]);

  const typing = useCallback(() => {
    if (Date.now() - told.current > TELL_EVERY) {
      told.current = Date.now();
      tell(true);
    }
    clearTimeout(stopTimer.current);
    stopTimer.current = setTimeout(stopped, STOP_AFTER);
  }, [stopped, tell]);

  const heard = useCallback((is_typing: boolean) => {
    setTheirs(is_typing);
    clearTimeout(forgetTimer.current);
    if (is_typing) forgetTimer.current = setTimeout(() => setTheirs(false), FORGET_AFTER);
  }, []);

  useEffect(
    () => () => {
      stopped();
      clearTimeout(forgetTimer.current);
    },
    [stopped],
  );

  return { theirs, heard, typing, stopped };
}
