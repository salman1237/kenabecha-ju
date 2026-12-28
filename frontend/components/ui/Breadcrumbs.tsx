"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";

import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

export interface Crumb {
  label: string;
  /** Leave it out for the page you are on. */
  href?: string;
}

export function Breadcrumbs({ items, className }: { items: Crumb[]; className?: string }) {
  const { t } = useLanguage();
  return (
    <nav aria-label={t.common.breadcrumb} className={cn("min-w-0", className)}>
      <ol className="flex min-w-0 items-center gap-1.5 text-ink2">
        {items.map((item, i) => (
          <li key={`${item.label}-${i}`} className={cn("flex items-center gap-1.5", i === items.length - 1 && "min-w-0")}>
            {i > 0 && <ChevronRight className="size-4 shrink-0" aria-hidden="true" />}
            {item.href ? (
              <Link
                href={item.href}
                className="inline-flex min-h-11 min-w-11 items-center whitespace-nowrap hover:text-ink hover:underline hover:underline-offset-4"
              >
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="truncate text-ink">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
