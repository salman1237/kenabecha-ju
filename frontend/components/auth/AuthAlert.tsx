import { CircleAlert } from "lucide-react";

/** What the server said no to, above the form. */
export function AuthAlert({ children, action }: { children?: React.ReactNode; action?: React.ReactNode }) {
  if (!children) return null;
  return (
    <div role="alert" className="flex animate-popin gap-[11px] rounded-lg bg-brick-soft px-4 pt-[13px] pb-[11px] font-medium text-brick">
      <CircleAlert className="mt-0.5 size-[21px] shrink-0" aria-hidden="true" />
      <div>
        {children}
        {action && <div>{action}</div>}
      </div>
    </div>
  );
}
