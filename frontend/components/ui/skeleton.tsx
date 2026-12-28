import { cn } from "@/lib/utils";

/** Loading, in the shape of what is coming. */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="skeleton" aria-hidden="true" className={cn("shimmer rounded-md", className)} {...props} />;
}

export { Skeleton };
