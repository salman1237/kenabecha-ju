"use client";

import { BadgeCheck } from "lucide-react";

import { useLanguage } from "@/context/LanguageContext";

/** Why it pays to come in with the email that JU gave, and how such an email looks. */
export function JuEmailCard({ children }: { children?: React.ReactNode }) {
  const { t } = useLanguage();
  return (
    <div className="flex gap-3.5 rounded-[20px] bg-leaf-soft p-5">
      <BadgeCheck className="size-[30px] shrink-0 stroke-[1.7] text-leaf" aria-hidden="true" />
      <div className="min-w-0">
        <b className="t-h4">{t.auth.juEmailTitle}</b>
        <p className="mt-1">{t.auth.juEmailBody}</p>
        <p className="mt-1.5 text-sm wrap-anywhere text-ink2">{t.auth.juEmailExample}</p>
        {children}
      </div>
    </div>
  );
}
