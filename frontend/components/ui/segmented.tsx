"use client";

import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/** Two to four views of the same thing, side by side. */
export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string;
  value: T;
  onChange: (next: T) => void;
  options: { value: T; label: string; icon?: LucideIcon; iconOnly?: boolean }[];
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("inline-flex gap-0.5 rounded-[15px] bg-sunk p-1", className)}>
      {options.map(({ value: option, label: text, icon: Icon, iconOnly }) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          aria-label={iconOnly ? text : undefined}
          onClick={() => onChange(option)}
          className={cn(
            "inline-flex min-h-11 min-w-[46px] flex-1 items-center justify-center gap-2 rounded-md px-4 pt-0.5 font-[580] whitespace-nowrap transition-[background-color,box-shadow] duration-150 aria-pressed:bg-raised aria-pressed:shadow-[0_1px_3px_rgb(15_33_26/0.18)] dark:aria-pressed:shadow-none",
            iconOnly && "px-2 pt-0",
          )}
        >
          {Icon && <Icon className="size-5 shrink-0" aria-hidden="true" />}
          {!iconOnly && text}
        </button>
      ))}
    </div>
  );
}
