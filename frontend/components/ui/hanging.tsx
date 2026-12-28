import Link from "next/link";
import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

/** The wooden peg that holds something on the line. */
export function Peg() {
  return (
    <span
      aria-hidden="true"
      className="absolute -top-[18px] left-1/2 z-1 h-8 w-3 -translate-x-1/2 rounded-[3px] bg-[linear-gradient(90deg,#f2c879_55%,#cf9c47_55%)]"
    />
  );
}

/** Something on the line: it swings out once when the page opens, and again when you touch it. */
export function Hanging({
  href,
  label,
  turn,
  delay,
  style,
  className,
  children,
}: {
  href: string;
  label: string;
  /** How crooked it hangs, in degrees. */
  turn: number;
  /** Seconds until it settles, so that not all of them move as one. */
  delay: number;
  style?: CSSProperties;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={cn("group/hang hanging absolute block rounded-xl focus-visible:outline-pollen", className)}
      style={{ "--turn": `${turn}deg`, animationDelay: `${delay}s`, ...style } as CSSProperties}
    >
      <span className="block origin-[50%_-6px] group-hover/hang:animate-swing">
        <Peg />
        {children}
      </span>
    </Link>
  );
}
