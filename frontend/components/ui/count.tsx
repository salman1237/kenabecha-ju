"use client";

import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

/** How many wait for you. Put the number into the label of the control too: this dot is only for the eye. */
export function Count({ value, className }: { value: number; className?: string }) {
  const { fmt } = useLanguage();
  if (value <= 0) return null;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "h-5 min-w-5 rounded-full bg-flower px-[5px] pt-0.5 text-center text-[0.8125rem] leading-[18px] font-bold text-on-flower",
        className,
      )}
    >
      {value > 9 ? `${fmt.plainNumber(9)}+` : fmt.plainNumber(value)}
    </span>
  );
}
