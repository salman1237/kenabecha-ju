"use client";

import { ChevronDown } from "lucide-react";
import * as React from "react";

import { useField } from "@/components/ui/FormField";
import { fieldClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** The browser's own select. A phone opens its own list for it, which no copy does as well. */
export function NativeSelect({
  className,
  wrapperClassName,
  ...props
}: React.ComponentProps<"select"> & { wrapperClassName?: string }) {
  const field = useField();
  return (
    <span className={cn("relative block", wrapperClassName)}>
      <select {...field} className={cn(fieldClass, "cursor-pointer appearance-none truncate pr-11", className)} {...props} />
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-3.5 size-5 -translate-y-1/2"
        aria-hidden="true"
      />
    </span>
  );
}
