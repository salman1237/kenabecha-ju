"use client";

import { Ban } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { blockUser, getBlocked, unblockUser } from "@/lib/api/users";
import { translateApiError } from "@/lib/i18n/errors";

/** Blocks a person, or takes it back. Nothing for oneself and for visitors. */
export function BlockButton({
  id,
  name,
  onChange,
  onlyUndo = false,
  className,
}: {
  id: string;
  /** What the person is called where the button stands. In a chat with a shop that is the shop. */
  name: string;
  onChange?: () => void;
  /** Shows only the way back, and nothing to somebody who blocked nobody. */
  onlyUndo?: boolean;
  className?: string;
}) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [blocked, setBlocked] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const other = !!user && user.id !== id;

  useEffect(() => {
    if (!other) return;
    let current = true;
    getBlocked().then(
      (list) => current && setBlocked(list.some((person) => person.id === id)),
      // Blocking has to work also when the list does not come. The server takes it twice.
      () => current && setBlocked(false),
    );
    return () => {
      current = false;
    };
  }, [other, id]);

  if (!other || blocked === null || (onlyUndo && !blocked)) return null;
  if (blocked)
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className={className}
        loading={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await unblockUser(id);
            setBlocked(false);
            toast.success(t.block.undone.replace("{name}", name));
            onChange?.();
          } catch (err) {
            toast.error(translateApiError(err, t));
          } finally {
            setBusy(false);
          }
        }}
      >
        {!busy && <Ban aria-hidden="true" />}
        {t.block.unblock}
      </Button>
    );
  return (
    <ConfirmButton
      variant="ghost"
      size="sm"
      className={className}
      title={t.block.title.replace("{name}", name)}
      body={t.block.body}
      action={t.block.button}
      onConfirm={async () => {
        await blockUser(id);
        setBlocked(true);
        toast.success(t.block.done.replace("{name}", name));
        onChange?.();
      }}
    >
      <Ban aria-hidden="true" />
      {t.block.button}
    </ConfirmButton>
  );
}
