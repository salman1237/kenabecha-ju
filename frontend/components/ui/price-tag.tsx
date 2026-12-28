import { cn } from "@/lib/utils";

/** The paper price tag. The one loud thing on a page, so it is only ever used for a price. */
export function PriceTag({
  children,
  before,
  after,
  size,
  tone,
  className,
}: {
  /** The finished text, such as "৳450". */
  children: React.ReactNode;
  /** "From", when a listing has several prices. */
  before?: React.ReactNode;
  /** "/kg", when it is sold by the unit. */
  after?: React.ReactNode;
  size?: "xs" | "card" | "xl";
  tone?: "free" | "gone";
  className?: string;
}) {
  return (
    <span className={cn("price-tag", className)} data-size={size} data-tone={tone}>
      {before && <small>{before}</small>}
      <b>{children}</b>
      {after && <small>{after}</small>}
    </span>
  );
}
