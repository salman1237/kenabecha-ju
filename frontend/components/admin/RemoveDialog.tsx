"use client";

import { RotateCcw } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-button";
import { FormField } from "@/components/ui/FormField";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/context/LanguageContext";
import type { Removal, ReportReason } from "@/types/api";

const REASONS: ReportReason[] = ["spam", "scam_fraud", "inappropriate_content", "counterfeit", "harassment", "other"];

/** Asks why before something goes. The owner reads the reason and the note. */
export function RemoveDialog({
  open,
  onOpenChange,
  title,
  body,
  noteFor,
  action,
  question,
  extra,
  onRemove,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  body: string;
  /** Who reads the note, when it is not the owner of something. */
  noteFor?: string;
  /** For something else than removing: what the button says, how it asks why, and one more field. */
  action?: string;
  question?: string;
  extra?: React.ReactNode;
  onRemove: (removal: Removal) => Promise<unknown>;
}) {
  const { t } = useLanguage();
  const [reason, setReason] = useState<ReportReason | "">("");
  const [note, setNote] = useState("");
  const change = (next: boolean) => {
    if (!next) {
      setReason("");
      setNote("");
    }
    onOpenChange(next);
  };
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={change}
      title={title}
      body={body}
      action={action ?? t.admin.remove}
      // "Other" alone would tell the owner nothing.
      disabled={!reason || (reason === "other" && !note.trim())}
      fields={
        <>
          {extra}
          <FormField label={question ?? t.admin.removal.why} htmlFor="removal-reason">
            <NativeSelect id="removal-reason" value={reason} onChange={(e) => setReason(e.target.value as ReportReason)}>
              <option value="">{t.admin.removal.choose}</option>
              {REASONS.map((key) => (
                <option key={key} value={key}>
                  {t.report[key]}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField label={noteFor ?? t.admin.removal.note} htmlFor="removal-note" hint={t.admin.removal.noteHint} optional={reason !== "other"}>
            <Textarea id="removal-note" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          </FormField>
        </>
      }
      onConfirm={async () => {
        if (reason) await onRemove({ reason, note: note.trim() });
      }}
    />
  );
}

/** Takes a removal by staff back. */
export function RestoreButton({ name, body, onConfirm }: { name: string; body?: string; onConfirm: () => Promise<unknown> }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" aria-label={t.admin.removal.restoreOne.replace("{title}", name)} onClick={() => setOpen(true)}>
        <RotateCcw aria-hidden="true" />
        {t.admin.removal.restore}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t.admin.removal.restoreQuestion.replace("{title}", name)}
        body={body ?? t.admin.removal.restoreBody}
        action={t.admin.removal.restore}
        variant="ink"
        onConfirm={onConfirm}
      />
    </>
  );
}
