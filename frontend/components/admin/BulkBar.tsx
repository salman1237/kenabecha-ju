"use client";

import type { LucideIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-button";
import { useLanguage } from "@/context/LanguageContext";
import { translateApiError, translateFailure } from "@/lib/i18n/errors";
import type { BulkResult } from "@/types/api";

export interface BulkAction {
  label: string;
  icon?: LucideIcon;
  /** Leave it out for something that opens its own question. */
  run?: (ids: string[]) => Promise<BulkResult>;
  onClick?: () => void;
  /** Asks first. */
  confirm?: { title: string; body: string };
}

/** Says how many worked: a moderator who reads "done" and finds three of twenty still up was misled by the tool. */
export function useBulkResult() {
  const { t, fmt } = useLanguage();
  return ({ succeeded, failed }: BulkResult) => {
    const done = fmt.count(succeeded.length, t.admin.done);
    if (!failed.length) toast.success(done);
    else toast.warning(`${done} ${fmt.count(failed.length, t.admin.notDone)}`, { description: translateFailure(failed[0], t) });
  };
}

/** What can be done with all chosen rows at once. */
export function BulkButtons({ ids, clear, onDone, actions }: { ids: string[]; clear: () => void; onDone: () => void; actions: BulkAction[] }) {
  const { t } = useLanguage();
  const say = useBulkResult();
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<BulkAction | null>(null);
  const [open, setOpen] = useState(false);

  const perform = async (action: BulkAction) => {
    say(await action.run!(ids));
    clear();
    onDone();
  };
  const now = async (action: BulkAction) => {
    setBusy(true);
    try {
      await perform(action);
    } catch (err) {
      toast.error(translateApiError(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {actions.map((action) => (
        <Button
          key={action.label}
          variant="ghost"
          size="sm"
          className="text-page hover:bg-page/15"
          disabled={busy}
          onClick={() => {
            if (action.onClick) action.onClick();
            else if (action.confirm) {
              setAsking(action);
              setOpen(true);
            } else now(action);
          }}
        >
          {action.icon && <action.icon aria-hidden="true" />}
          {action.label}
        </Button>
      ))}
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={asking?.confirm?.title ?? ""}
        body={asking?.confirm?.body ?? ""}
        action={asking?.label ?? ""}
        onConfirm={async () => {
          if (asking) await perform(asking);
        }}
      />
    </>
  );
}
