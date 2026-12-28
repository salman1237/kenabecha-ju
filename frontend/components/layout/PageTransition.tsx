"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";

/** A new page fades in, in CSS. The first page does not: it is in the HTML and has to be readable at once. */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // One page with two addresses: opening a chat leaves the list beside it where it was.
  const path = pathname.startsWith("/inbox/") ? "/inbox" : pathname;
  const [first] = useState(path);
  const [moved, setMoved] = useState(false);
  if (!moved && path !== first) setMoved(true);
  return (
    <div key={path} className={moved ? "animate-dim" : undefined}>
      {children}
    </div>
  );
}
