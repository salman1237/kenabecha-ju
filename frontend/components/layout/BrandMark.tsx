"use client";

import { SmartImage } from "@/components/ui/SmartImage";
import { useNavigation } from "@/context/NavigationContext";
import { cn } from "@/lib/utils";

/** The logo the admin has set, or our own: a shopping bag with the Shaheed Minar of the campus and a price tag. */
export function BrandMark({ className, onPad = false }: { className?: string; onPad?: boolean }) {
  const { site_info } = useNavigation();
  if (site_info.logo_url)
    return (
      <span className={cn("block size-[42px] shrink-0 overflow-hidden rounded-md", className)}>
        <SmartImage src={site_info.logo_url} alt="" sizes="48px" eager />
      </span>
    );
  return (
    <svg viewBox="0 0 48 48" className={cn("size-[42px] shrink-0", className)} aria-hidden="true">
      <path
        d="M15 17v-4a9 9 0 0 1 18 0v4"
        fill="none"
        stroke={onPad ? "#3fb27c" : "var(--leaf)"}
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <path
        d="M7.4 15.500h33.200a2 2 0 0 1 2 1.800l2.300 23.600a4 4 0 0 1-4 4.400H7.100a4 4 0 0 1-4-4.400l2.300-23.600a2 2 0 0 1 2-1.800z"
        fill="#0f7f50"
      />
      <path d="M20 23h1.700v2h1.500v-2h1.600v2h1.500v-2H28v8h2.600v14.300H17.400V31H20z" fill="#fff" />
      <path d="M21.500 45.300v-4.800a2.500 2.500 0 0 1 5 0v4.800z" fill="#0f7f50" />
      <path d="M34 14.500l7.600-3 5.400 5.600-2.400 11-9.200-2z" fill="#ffd21f" />
      <circle cx="40.200" cy="15.800" r="1.700" fill="#0f211a" />
    </svg>
  );
}
