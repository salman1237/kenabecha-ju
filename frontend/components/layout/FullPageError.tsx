"use client";

import { House, RotateCcw, Search, Unlink } from "lucide-react";

import { Button, ButtonLink } from "@/components/ui/button";
import { useLanguage } from "@/context/LanguageContext";

/** A whole page that failed. For a part of a page there is ErrorState. */
export function FullPageError({
  title,
  description,
  digest,
  onRetry,
}: {
  title: string;
  description: string;
  /** Leads to the matching line in the log of the server. */
  digest?: string;
  onRetry?: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="wrap grid justify-items-center py-16 text-center md:py-28" role="alert">
      <span className="grid size-16 place-items-center rounded-[20px] bg-brick-soft text-brick" aria-hidden="true">
        <Unlink className="size-[30px] stroke-[1.6]" />
      </span>
      <h1 className="t-h1 mt-5">{title}</h1>
      <p className="t-lead mt-2.5 max-w-[46ch]">{description}</p>
      {digest && (
        <p className="mt-3 text-ink2">
          {t.errorPages.code} <code className="rounded-sm bg-sunk px-2 py-1 font-mono text-sm text-ink">{digest}</code>
        </p>
      )}
      <div className="mt-7 flex flex-wrap justify-center gap-2.5">
        {onRetry && (
          <Button onClick={onRetry}>
            <RotateCcw aria-hidden="true" />
            {t.common.tryAgain}
          </Button>
        )}
        <ButtonLink variant={onRetry ? "outline" : "default"} href="/listings">
          <Search aria-hidden="true" />
          {t.errorPages.browse}
        </ButtonLink>
        <ButtonLink variant="outline" href="/">
          <House aria-hidden="true" />
          {t.errorPages.goHome}
        </ButtonLink>
      </div>
    </div>
  );
}
