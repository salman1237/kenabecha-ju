"use client";

import { useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/context/LanguageContext";
import { translateApiError } from "@/lib/i18n/errors";

type Question = {
  title: string;
  body: React.ReactNode;
  /** What the button in the question says. */
  action: string;
  onConfirm: () => Promise<unknown>;
  /** Something to fill in before the answer, and whether the button has to wait for it. */
  fields?: React.ReactNode;
  disabled?: boolean;
  /** Red, unless nothing is lost by it. */
  variant?: "destructive" | "default" | "ink";
};

/** The question alone, for a menu whose items open it. Stays open when the server refuses, and says why. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  body,
  action,
  onConfirm,
  fields,
  disabled,
  variant,
  children,
}: Question & { open: boolean; onOpenChange: (open: boolean) => void; children?: React.ReactNode }) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
      onOpenChange(false);
    } catch (err) {
      toast.error(translateApiError(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {children}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="wrap-break-word">{title}</AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        {fields}
        <AlertDialogFooter>
          <AlertDialogCancel>{t.common.cancel}</AlertDialogCancel>
          <AlertDialogAction variant={variant} loading={busy} disabled={disabled} onClick={confirm}>
            {action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** A button that asks once more before it does something that cannot be taken back. */
export function ConfirmButton({
  title,
  body,
  action,
  onConfirm,
  children,
  ...button
}: Omit<Question, "fields" | "disabled" | "variant"> & Omit<React.ComponentProps<typeof Button>, "title" | "onClick">) {
  const [open, setOpen] = useState(false);
  return (
    <ConfirmDialog {...{ open, title, body, action, onConfirm }} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button type="button" variant="destructive" {...button} />}>{children}</AlertDialogTrigger>
    </ConfirmDialog>
  );
}
