"use client";

import { Slider as SliderPrimitive } from "@base-ui/react/slider";

import { cn } from "@/lib/utils";

function Slider({
  className,
  value,
  defaultValue,
  min = 0,
  max = 100,
  labels,
  say,
  ...props
}: SliderPrimitive.Root.Props & {
  /** One name for each knob, for screen readers. */
  labels: string[];
  /** What a position means, when it is more than its number. */
  say?: (value: number) => string;
}) {
  return (
    <SliderPrimitive.Root
      data-slot="slider"
      className={cn("w-full", className)}
      value={value}
      defaultValue={defaultValue}
      min={min}
      max={max}
      thumbAlignment="edge"
      {...props}
    >
      <SliderPrimitive.Control className="flex h-11 w-full touch-none items-center select-none">
        <SliderPrimitive.Track className="relative h-1.5 w-full rounded-full bg-line">
          <SliderPrimitive.Indicator className="h-full rounded-full bg-flower" />
          {labels.map((label, index) => (
            <SliderPrimitive.Thumb
              key={label}
              index={index}
              aria-label={label}
              getAriaValueText={say && ((_, value) => say(value))}
              className="block size-7 rounded-full border-[7px] border-flower bg-surface shadow-[0_1px_4px_rgb(15_33_26/0.3)] after:absolute after:-inset-3 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-sky"
            />
          ))}
        </SliderPrimitive.Track>
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}

export { Slider };
