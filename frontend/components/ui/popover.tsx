"use client";

import { Popover as PopoverPrimitive } from "@base-ui/react/popover";

import { cn } from "@/lib/utils";

const Popover = PopoverPrimitive.Root;
const PopoverTrigger = PopoverPrimitive.Trigger;
const PopoverTitle = PopoverPrimitive.Title;

/** A panel that hangs from a button. On a phone it is as wide as the screen. */
function PopoverContent({
  align = "end",
  sideOffset = 8,
  className,
  ...props
}: PopoverPrimitive.Popup.Props & Pick<PopoverPrimitive.Positioner.Props, "align" | "sideOffset">) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Positioner className="z-50" align={align} sideOffset={sideOffset} collisionPadding={8}>
        <PopoverPrimitive.Popup
          data-slot="popover-content"
          className={cn(
            "max-h-(--available-height) w-[calc(100vw-1rem)] origin-(--transform-origin) animate-popin overflow-y-auto overscroll-contain rounded-[20px] border border-line bg-surface text-ink shadow-float outline-none transition-opacity duration-100 data-ending-style:opacity-0",
            className,
          )}
          {...props}
        />
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  );
}

export { Popover, PopoverContent, PopoverTitle, PopoverTrigger };
