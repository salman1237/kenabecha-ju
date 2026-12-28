"use client";

import { Input as InputPrimitive } from "@base-ui/react/input";
import * as React from "react";

import { useField } from "@/components/ui/FormField";
import { cn } from "@/lib/utils";

/** The look of every field: input, textarea and select. */
export const fieldClass =
  "block w-full min-w-0 min-h-[52px] rounded-lg border-[1.5px] border-ctl bg-surface px-4 pt-[3px] text-base leading-[1.4] text-ink transition-[border-color] duration-150 hover:border-ink focus:border-transparent focus:outline-3 focus:outline-offset-1 focus:outline-sky disabled:cursor-not-allowed disabled:border-line disabled:bg-sunk disabled:text-ink2 aria-invalid:border-2 aria-invalid:border-brick";

function Input({ className, type, onWheel, ...props }: React.ComponentProps<"input">) {
  const field = useField();
  // A number field changes its value when the wheel turns over it. Leaving the field stops that.
  const handleWheel =
    type === "number"
      ? (e: React.WheelEvent<HTMLInputElement>) => {
          onWheel?.(e);
          e.currentTarget.blur();
        }
      : onWheel;

  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      onWheel={handleWheel}
      {...field}
      className={cn(
        fieldClass,
        "file:mr-3 file:inline-flex file:h-11 file:border-0 file:bg-transparent file:font-semibold file:text-ink",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
