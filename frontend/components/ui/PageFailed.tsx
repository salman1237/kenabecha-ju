"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { ErrorState } from "@/components/ui/ErrorState";
import { useLanguage } from "@/context/LanguageContext";

/** In place of a page whose data the server could not get. Trying again asks the server once more. */
export function PageFailed({ title }: { title?: string }) {
  const router = useRouter();
  const { t } = useLanguage();
  const [busy, start] = useTransition();
  return (
    <ErrorState
      title={title}
      description={t.errors.network}
      onRetry={busy ? undefined : () => start(() => router.refresh())}
    />
  );
}
