"use client";

import { X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { BrandMark } from "@/components/layout/BrandMark";
import { buttonVariants } from "@/components/ui/button";
import { useLanguage } from "@/context/LanguageContext";
import { APP_BAR_COOKIE, appLink, PLAY_URL, type AppBarLink } from "@/lib/phoneApp";
import { isForm, isWorkspace } from "@/lib/shell";

/** Offers the phone app at the top of a page, on Android only. The server decides about it, so the page never jumps. */
export function AppBar({ link }: { link: AppBarLink }) {
  const { t } = useLanguage();
  const path = usePathname();
  const [closed, setClosed] = useState(false);
  if (!link || closed || isForm(path) || isWorkspace(path)) return null;

  const close = () => {
    document.cookie = `${APP_BAR_COOKIE}=closed;path=/;max-age=${60 * 60 * 24 * 365};samesite=lax`;
    setClosed(true);
  };

  return (
    <aside aria-label={t.phoneApp.label} className="border-b border-line bg-surface">
      <div className="wrap flex min-h-16 items-center gap-2.5 py-2 max-md:pl-1.5">
        <button
          type="button"
          onClick={close}
          aria-label={t.phoneApp.close}
          className="grid size-11 shrink-0 place-items-center rounded-md text-ink2 transition-colors hover:bg-sunk"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
        <BrandMark className="size-10" />
        <p className="min-w-0 flex-1 pt-0.5 leading-[1.25]">
          <span className="block text-base font-[580] text-balance">{t.phoneApp.better}</span>
          <span className="block text-[0.875rem] text-ink2">{t.phoneApp.free}</span>
        </p>
        <a
          href={link === "app" ? appLink(path) : PLAY_URL}
          data-app-bar=""
          className={buttonVariants({ variant: "ink", size: "sm" })}
        >
          {t.phoneApp.open}
        </a>
      </div>
    </aside>
  );
}
