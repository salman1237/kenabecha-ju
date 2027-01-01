"use client";

import { Switch as SwitchPrimitive } from "@base-ui/react/switch";

import { cn } from "@/lib/utils";

/** For settings that apply at once. Wrap it in a label, or pass aria-label. */
export function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        "relative inline-flex h-8 w-[54px] shrink-0 items-center rounded-full bg-ctl transition-colors duration-200 after:absolute after:-inset-1.5 data-checked:bg-leaf data-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block size-6 translate-x-1 rounded-full bg-white transition-transform duration-200 ease-snap data-checked:translate-x-[26px] dark:bg-page" />
    </SwitchPrimitive.Root>
  );
}
