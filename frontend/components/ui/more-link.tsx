import { ArrowRight } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { cn } from "@/lib/utils";

/** "View all" and its kind: the arrow leans forward when you point at it. */
export function MoreLink({ className, children, ...props }: React.ComponentProps<typeof Link>) {
  return (
    <Link
      className={cn("group/more inline-flex min-h-11 items-center gap-1.5 font-semibold text-flower-ink", className)}
      {...props}
    >
      {children}
      <ArrowRight
        className="-mt-0.5 size-[19px] transition-transform duration-200 ease-snap group-hover/more:translate-x-1"
        aria-hidden="true"
      />
    </Link>
  );
}

/** A link inside a sentence. */
export const textLinkClass =
  "font-semibold text-flower-ink underline decoration-[1.5px] underline-offset-4 hover:decoration-[2.5px]";
