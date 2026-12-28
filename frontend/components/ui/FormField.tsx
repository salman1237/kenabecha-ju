"use client";

import { CircleAlert } from "lucide-react";
import { createContext, useContext } from "react";

import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

type FieldState = { "aria-describedby"?: string; "aria-invalid"?: true };

const FieldContext = createContext<FieldState>({});

/** Lets the input inside a FormField point at its hint and its error, so a screen reader reads them out. */
export const useField = () => useContext(FieldContext);

export function FormField({
  label,
  htmlFor,
  error,
  hint,
  optional,
  hideLabel,
  aside,
  className,
  children,
}: {
  label: React.ReactNode;
  htmlFor: string;
  error?: string;
  hint?: React.ReactNode;
  /** Says "(optional)" behind the label. Everything else is required. */
  optional?: boolean;
  hideLabel?: boolean;
  /** Something small on the right of the label, such as a letter counter. */
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const { t } = useLanguage();
  const describedBy = error ? `${htmlFor}-error` : hint ? `${htmlFor}-hint` : undefined;
  return (
    <div className={cn("grid min-w-0 content-start gap-[7px]", className)}>
      <div className={cn("flex items-baseline justify-between gap-3", hideLabel && "sr-only")}>
        <label htmlFor={htmlFor} className="leading-[1.3] font-semibold">
          {label}
          {optional && <span className="font-normal text-ink2"> ({t.common.optional})</span>}
        </label>
        {aside && <span className="t-num text-sm text-ink2">{aside}</span>}
      </div>
      <FieldContext value={{ "aria-describedby": describedBy, "aria-invalid": error ? true : undefined }}>
        {children}
      </FieldContext>
      {hint && !error && (
        <p id={`${htmlFor}-hint`} className="text-sm text-ink2">
          {hint}
        </p>
      )}
      <FieldError id={`${htmlFor}-error`}>{error}</FieldError>
    </div>
  );
}

/** Several choices under one question. */
export function FieldGroup({
  label,
  error,
  hint,
  optional,
  className,
  children,
}: Pick<React.ComponentProps<typeof FormField>, "label" | "error" | "hint" | "optional" | "className" | "children">) {
  const { t } = useLanguage();
  return (
    <fieldset className={cn("min-w-0", className)}>
      <legend className="mb-2.5 leading-[1.3] font-semibold">
        {label}
        {optional && <span className="font-normal text-ink2"> ({t.common.optional})</span>}
      </legend>
      {children}
      {hint && !error && <p className="mt-[7px] text-sm text-ink2">{hint}</p>}
      <FieldError className="mt-[7px]">{error}</FieldError>
    </fieldset>
  );
}

export function FieldError({ id, className, children }: { id?: string; className?: string; children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className={cn("flex items-start gap-[7px] text-sm font-medium text-brick", className)}>
      <CircleAlert className="mt-px size-[18px] shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
