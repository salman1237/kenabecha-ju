"use client";

import Link from "next/link";
import * as React from "react";

import { useLanguage } from "@/context/LanguageContext";

/** A link that an admin typed in: a page of ours, or another website, which opens in a new tab. */
export function ManagedLink({ href, children, ...props }: Omit<React.ComponentProps<"a">, "href" | "ref"> & { href: string }) {
  const { t } = useLanguage();
  if (href.startsWith("/"))
    return (
      <Link href={href} {...props}>
        {children}
      </Link>
    );
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
      {children}
      <span className="sr-only"> ({t.common.newTab})</span>
    </a>
  );
}
