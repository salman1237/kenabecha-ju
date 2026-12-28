"use client";

import { Check } from "lucide-react";

import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

/** Where you are in a form of several steps: little tags on a line. */
export function Steps({ labels, current, name }: { labels: string[]; current: number; name: string }) {
  const { fmt } = useLanguage();
  return (
    <ol
      aria-label={name}
      style={{ gridTemplateColumns: `repeat(${labels.length}, 1fr)` }}
      className="relative mb-[30px] grid before:absolute before:inset-x-0 before:top-[13px] before:border-t-[3px] before:border-line"
    >
      {labels.map((label, i) => (
        <li
          key={label}
          aria-current={i === current ? "step" : undefined}
          className={cn("relative grid justify-items-start gap-2 text-sm font-[560]", i === current ? "text-ink" : "text-ink2")}
        >
          <span
            className={cn(
              "inline-flex h-7 min-w-11 origin-[10px_0] items-center rounded-[7px] pt-0.5 pr-2.5 pl-5 text-base font-[760] [clip-path:polygon(10px_0,100%_0,100%_100%,10px_100%,0_70%,0_30%)]",
              i < current && "bg-[#0a6b43] text-white",
              i === current && "animate-swing bg-pollen text-on-pollen",
              i > current && "bg-sunk text-ink2",
            )}
          >
            {i < current ? <Check className="size-[19px]" aria-hidden="true" /> : fmt.plainNumber(i + 1)}
          </span>
          {label}
        </li>
      ))}
    </ol>
  );
}
