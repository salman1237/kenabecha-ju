"use client";

import { Flag } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Choice } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/FormField";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { createReport } from "@/lib/api/reports";
import { translateApiError } from "@/lib/i18n/errors";
import type { ReportReason, ReportTargetType } from "@/types/api";

// The same values as ReportReason in the backend.
const REASONS: ReportReason[] = ["spam", "scam_fraud", "inappropriate_content", "counterfeit", "harassment", "other"];

/** Tells the admins about a listing, a shop or a person. */
export function ReportButton({
  targetType,
  targetId,
  label,
  iconOnly = false,
  className,
}: {
  targetType: ReportTargetType;
  targetId: string;
  label?: string;
  iconOnly?: boolean;
  className?: string;
}) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("spam");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  if (!user || user.id === targetId) return null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await createReport(targetType, targetId, reason, note.trim() || undefined);
      toast.success(t.report.submitted);
      setOpen(false);
      setNote("");
    } catch (err) {
      toast.error(translateApiError(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        aria-label={iconOnly ? (label ?? t.report.button) : undefined}
        render={<Button variant={iconOnly ? "edge" : "ghost"} size={iconOnly ? "icon" : "sm"} className={className} />}
      >
        <Flag aria-hidden="true" />
        {!iconOnly && (label ?? t.report.button)}
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{t.report.title}</DialogTitle>
            <DialogDescription>{t.report.hint}</DialogDescription>
          </DialogHeader>
          <div role="radiogroup" aria-label={t.report.title}>
            {REASONS.map((value) => (
              <Choice key={value} type="radio" name={id} checked={reason === value} onChange={() => setReason(value)}>
                {t.report[value]}
              </Choice>
            ))}
          </div>
          <FormField label={t.report.note} htmlFor={`${id}-note`} optional>
            <Textarea id={`${id}-note`} rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </FormField>
          <DialogFooter>
            <Button type="submit" loading={busy}>
              {t.report.submit}
            </Button>
            <DialogClose render={<Button variant="ghost" />}>{t.common.cancel}</DialogClose>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
