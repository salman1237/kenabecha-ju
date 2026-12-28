"use client";

import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

const mark =
  "grid size-[22px] shrink-0 place-items-center border-2 border-ctl bg-surface text-on-flower transition-colors peer-checked:border-flower peer-checked:bg-flower peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-sky peer-disabled:border-line peer-disabled:bg-sunk [&>*]:opacity-0 peer-checked:[&>*]:opacity-100";

/** A box or a round choice with its words. The whole row can be pressed. */
export function Choice({
  type = "checkbox",
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"input">, "type"> & { type?: "checkbox" | "radio" }) {
  return (
    <label className={cn("relative flex min-h-11 w-full cursor-pointer items-center gap-3", className)}>
      <input type={type} className="peer absolute inset-0 size-full cursor-pointer opacity-0" {...props} />
      <span className={cn(mark, type === "radio" ? "rounded-full" : "rounded-[7px]")} aria-hidden="true">
        {type === "radio" ? <span className="size-2 rounded-full bg-on-flower" /> : <Check className="size-4 stroke-[2.6]" />}
      </span>
      <span className="min-w-0 pt-0.5">{children}</span>
    </label>
  );
}

/** A choice big enough for a second line, for the few that matter most on a page. */
export function PickCard({
  type = "radio",
  title,
  hint,
  icon,
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "type" | "title"> & {
  type?: "checkbox" | "radio";
  title: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <label
      className={cn(
        "relative flex min-h-[52px] w-full cursor-pointer items-start gap-3 rounded-xl bg-surface px-4 pt-[15px] pb-[13px] shadow-[inset_0_0_0_1.5px_var(--line)] transition-[box-shadow,background-color] duration-150 hover:shadow-[inset_0_0_0_1.5px_var(--ctl)] has-checked:bg-flower-soft has-checked:shadow-[inset_0_0_0_2.5px_var(--flower)] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-sky",
        className,
      )}
    >
      <input type={type} className="peer absolute inset-0 size-full cursor-pointer opacity-0" {...props} />
      <span
        className={cn(mark, "mt-px peer-focus-visible:outline-0", type === "radio" ? "rounded-full" : "rounded-[7px]")}
        aria-hidden="true"
      >
        {type === "radio" ? <span className="size-2 rounded-full bg-on-flower" /> : <Check className="size-4 stroke-[2.6]" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        {hint && <span className="block text-sm text-ink2">{hint}</span>}
      </span>
      {icon}
    </label>
  );
}
