"use client";

import * as React from "react";

import { useField } from "@/components/ui/FormField";
import { fieldClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  const field = useField();
  return (
    <textarea
      data-slot="textarea"
      {...field}
      className={cn(fieldClass, "field-sizing-content min-h-30 resize-y py-[13px] leading-normal", className)}
      {...props}
    />
  );
}

export { Textarea };
