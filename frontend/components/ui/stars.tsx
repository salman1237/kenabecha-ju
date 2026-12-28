import { Star } from "lucide-react";

import { cn } from "@/lib/utils";

/** Five stars, read out as one sentence. */
export function Stars({ value, label, className }: { value: number; label: string; className?: string }) {
  return (
    <span role="img" aria-label={label} className={cn("inline-flex gap-px text-star", className)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={cn("size-[18px]", n <= Math.round(value) && "fill-current")} aria-hidden="true" />
      ))}
    </span>
  );
}

/** One star and the number, for cards and lines. */
export function Rate({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("t-num inline-flex items-center gap-1.5 font-[580] whitespace-nowrap", className)}>
      <Star className="-mt-0.5 size-[17px] shrink-0 fill-star text-star" aria-hidden="true" />
      {children}
    </span>
  );
}
