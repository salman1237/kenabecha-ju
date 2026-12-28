"use client";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Digits and one point. A Bangla keyboard writes ৪৫০, which means the same. */
export const cleanPrice = (text: string) =>
  text
    .replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x9e6))
    .replace(/[^\d.]/g, "")
    .replace(/(\..*)\./g, "$1");

/** A price in Taka. */
export function MoneyInput({
  large = false,
  className,
  onChange,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "type"> & { large?: boolean }) {
  return (
    <span className="relative block">
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute top-1/2 left-4 z-1 -translate-y-1/2 pt-[3px] leading-none font-bold",
          large ? "text-2xl" : "text-lg",
        )}
      >
        ৳
      </span>
      <Input
        inputMode="decimal"
        autoComplete="off"
        maxLength={8}
        className={cn(
          "font-bold tabular-nums",
          large ? "min-h-[62px] pl-[46px] text-2xl [font-stretch:88%]" : "pl-9 text-lg",
          className,
        )}
        onChange={(e) => {
          e.target.value = cleanPrice(e.target.value);
          onChange?.(e);
        }}
        {...props}
      />
    </span>
  );
}
