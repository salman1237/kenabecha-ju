import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export const tones = {
  ok: "bg-leaf-soft text-leaf",
  warn: "bg-pollen-soft text-ink",
  no: "bg-brick-soft text-brick",
  info: "bg-sky-soft text-sky",
  off: "bg-sunk text-ink2",
  hot: "bg-flower-soft text-flower-ink",
} as const;

export type Tone = keyof typeof tones;

/** A state is always an icon and a word: about one man in twelve cannot tell the colours apart. */
export function Status({
  tone,
  icon: Icon,
  className,
  children,
}: {
  tone: Tone;
  icon: LucideIcon;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex min-h-7 w-fit shrink-0 items-center gap-1.5 rounded-sm px-2.5 pt-0.5 text-sm leading-none font-[580] whitespace-nowrap",
        tones[tone],
        className,
      )}
    >
      <Icon className="-mt-0.5 size-[17px] shrink-0" aria-hidden="true" />
      {children}
    </span>
  );
}
