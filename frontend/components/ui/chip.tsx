import Link from "next/link";
import * as React from "react";

import { cn } from "@/lib/utils";

/** Filters and quick choices. Dark means chosen. */
export const chipClass =
  "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-surface px-4 pt-0.5 text-[1rem] leading-[1.1] font-[520] whitespace-nowrap text-ink shadow-[inset_0_0_0_1.5px_var(--line)] transition-[background-color,color,box-shadow] duration-150 hover:shadow-[inset_0_0_0_1.5px_var(--ctl)] aria-pressed:bg-ink aria-pressed:text-page aria-pressed:shadow-none aria-[current=page]:bg-ink aria-[current=page]:text-page aria-[current=page]:shadow-none [&_svg]:-mt-0.5 [&_svg]:size-[18px] [&_svg]:shrink-0";

export function Chip({ className, pressed, ...props }: React.ComponentProps<"button"> & { pressed?: boolean }) {
  return <button type="button" aria-pressed={pressed} className={cn(chipClass, className)} {...props} />;
}

export function ChipLink({ className, current, ...props }: React.ComponentProps<typeof Link> & { current?: boolean }) {
  return <Link aria-current={current ? "page" : undefined} className={cn(chipClass, className)} {...props} />;
}
