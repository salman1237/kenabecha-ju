"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useLanguage } from "@/context/LanguageContext";
import { getBlocked, unblockUser } from "@/lib/api/users";
import { translateApiError } from "@/lib/i18n/errors";
import type { BlockedUser } from "@/types/api";

/** Whom I blocked, with the way back. */
export function BlockedPeople() {
  const { t } = useLanguage();
  const [people, setPeople] = useState<BlockedUser[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = () =>
    getBlocked().then(
      (list) => {
        setPeople(list);
        setFailed(false);
      },
      () => setFailed(true),
    );
  useEffect(() => {
    load();
  }, []);

  if (failed) return <ErrorState onRetry={load} />;
  if (!people) return <Skeleton className="h-[52px] rounded-lg" aria-label={t.common.loading} />;
  if (!people.length) return <p className="text-ink2">{t.block.empty}</p>;
  return (
    <ul className="grid gap-3">
      {people.map(({ id, full_name: name, avatar_url: picture }) => (
        <li key={id} className="flex items-center gap-3">
          <UserAvatar name={name} avatarUrl={picture} />
          <span className="min-w-0 flex-1 truncate font-semibold">{name}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={busy === id}
            aria-label={`${t.block.unblock}: ${name}`}
            onClick={async () => {
              setBusy(id);
              try {
                await unblockUser(id);
                setPeople((before) => before?.filter((person) => person.id !== id) ?? null);
                toast.success(t.block.undone.replace("{name}", name));
              } catch (err) {
                toast.error(translateApiError(err, t));
              } finally {
                setBusy(null);
              }
            }}
          >
            {t.block.unblock}
          </Button>
        </li>
      ))}
    </ul>
  );
}
