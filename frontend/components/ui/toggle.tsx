"use client";

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";

import { cn } from "@/lib/utils";

/** An icon that stays pressed, such as Bold in the post editor. */
export function Toggle({ className, ...props }: TogglePrimitive.Props) {
  return (
    <TogglePrimitive
      className={cn(
        "inline-grid size-11 shrink-0 place-items-center rounded-md text-ink transition-colors hover:bg-sunk disabled:text-ink2 aria-pressed:bg-ink aria-pressed:text-page [&_svg]:size-5",
        className,
      )}
      {...props}
    />
  );
}
