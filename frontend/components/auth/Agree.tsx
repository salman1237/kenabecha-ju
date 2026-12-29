"use client";

import { textLinkClass } from "@/components/ui/more-link";
import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

/** The terms and the privacy policy, which everybody agrees to who makes an account. */
export function Agree({ className }: { className?: string }) {
  const { t } = useLanguage();
  const [start, rest] = t.auth.agree.split("{terms}");
  const [middle, end] = rest.split("{privacy}");
  const link = (href: string, words: string) => (
    <a href={href} target="_blank" className={textLinkClass} data-ui-ok="tap">
      {words}
      <span className="sr-only"> ({t.common.newTab})</span>
    </a>
  );
  return (
    <p className={cn("text-ink2", className)}>
      {start}
      {link("/terms", t.auth.agreeTerms)}
      {middle}
      {link("/privacy", t.auth.agreePrivacy)}
      {end}
    </p>
  );
}
