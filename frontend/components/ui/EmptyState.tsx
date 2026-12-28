import { Inbox, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/** An empty line with a free peg: something could hang here. Says what is missing and offers the first step. */
export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  plain = false,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  /** Without its own card, for use inside one. */
  plain?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-1.5 px-5 pt-6 pb-7 text-center",
        !plain && "rounded-3xl bg-surface",
        className,
      )}
    >
      <span className="relative grid h-32 w-[200px] place-items-center text-ctl" aria-hidden="true">
        <svg width="200" height="128" viewBox="0 0 200 128" fill="none" className="absolute inset-0">
          <path d="M2 8 Q100 46 198 8" stroke="currentColor" strokeWidth="2.5" />
          <rect x="62" y="36" width="76" height="84" rx="14" stroke="currentColor" strokeWidth="2.5" strokeDasharray="7 6" />
          <rect x="95" y="16" width="10" height="28" rx="3" className="fill-peg" />
        </svg>
        <Icon className="mt-8 size-8 stroke-[1.6] text-ink2" />
      </span>
      <h2 className="t-h3 mt-2">{title}</h2>
      {description && <p className="max-w-[34ch] text-pretty text-ink2">{description}</p>}
      {action && <div className="mt-3.5 flex flex-wrap justify-center gap-2.5">{action}</div>}
    </div>
  );
}
