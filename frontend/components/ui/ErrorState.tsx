"use client";

import { RotateCcw, Unlink } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/FormField";
import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

/** A page or a part of one did not load. Says so and offers the way on. */
export function ErrorState({
  title,
  description,
  onRetry,
  className,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
  className?: string;
}) {
  const { t } = useLanguage();
  return (
    <div role="alert" className={cn("flex flex-col items-start gap-2 rounded-3xl bg-surface p-5 md:p-7", className)}>
      <Unlink className="size-[30px] stroke-[1.6] text-brick" aria-hidden="true" />
      <h2 className="t-h3">{title ?? t.errorPages.crashTitle}</h2>
      <p className="max-w-[60ch] text-ink2">{description ?? t.errorPages.sectionBody}</p>
      {onRetry && (
        <Button size="sm" className="mt-3" onClick={onRetry}>
          <RotateCcw aria-hidden="true" />
          {t.common.tryAgain}
        </Button>
      )}
    </div>
  );
}

export { FieldError };
