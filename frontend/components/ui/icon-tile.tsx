import type { LucideIcon } from "lucide-react";

import { tones, type Tone } from "@/components/ui/status";
import { cn } from "@/lib/utils";

/** An icon on its own coloured square, in front of a row. The words beside it say the same. */
export function IconTile({ icon: Icon, tone = "off", className }: { icon: LucideIcon; tone?: Tone; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("grid size-11 shrink-0 place-items-center rounded-lg [&_svg]:size-[22px]", tones[tone], className)}
    >
      <Icon />
    </span>
  );
}
