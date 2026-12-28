import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/** The last picture of a flow: what happened, and the one thing to do next. */
export function AuthDone({
  icon: Icon,
  tone = "bg-leaf-soft text-leaf",
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  tone?: string;
  title: string;
  children: React.ReactNode;
  action: React.ReactNode;
}) {
  return (
    <div role="status" className="animate-popin">
      <span className={cn("grid size-[84px] place-items-center rounded-4xl", tone)}>
        <Icon className="size-11 stroke-[1.6]" aria-hidden="true" />
      </span>
      <h1 className="t-h1 mt-[22px]">{title}</h1>
      <p className="t-lead mt-2.5 mb-7 break-words">{children}</p>
      <div className="flex flex-wrap gap-2.5">{action}</div>
    </div>
  );
}
