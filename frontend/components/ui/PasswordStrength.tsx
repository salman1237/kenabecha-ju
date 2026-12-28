"use client";

import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

/** Advice only. The rule, eight characters, is checked by the form and by the server. */
function score(password: string): 1 | 2 | 3 | 4 {
  let points = 0;
  if (password.length >= 8) points++;
  if (password.length >= 12) points++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points++;
  if (/\d/.test(password)) points++;
  if (/[^\w\s]/.test(password)) points++;
  // A long phrase is good without any symbols.
  if (password.length >= 16) points = Math.max(points, 4);
  if (password.length < 8) return 1;
  return Math.min(Math.max(points, 1), 4) as 1 | 2 | 3 | 4;
}

const TONE = { 0: "", 1: "bg-brick", 2: "bg-pollen", 3: "bg-leaf", 4: "bg-leaf" };

export function PasswordStrength({ password }: { password: string }) {
  const { t } = useLanguage();
  const value = password ? score(password) : 0;
  const words = { 0: "", 1: t.auth.strengthWeak, 2: t.auth.strengthFair, 3: t.auth.strengthGood, 4: t.auth.strengthStrong };

  return (
    <div className="grid gap-1.5">
      <div className="flex gap-1" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-sunk">
            {value > 0 && i <= value && <span className={cn("block h-full origin-left animate-grow rounded-full", TONE[value])} />}
          </span>
        ))}
      </div>
      <p className="text-sm text-ink2" aria-live="polite">
        {value === 0 ? (
          t.auth.passwordHint
        ) : (
          <>
            {t.auth.strength} <span className="font-medium text-ink">{words[value]}</span>
          </>
        )}
      </p>
    </div>
  );
}
