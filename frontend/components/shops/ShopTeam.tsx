"use client";

import { Clock3, Send } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { ErrorState } from "@/components/ui/ErrorState";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { Status } from "@/components/ui/status";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { getCollaborators, inviteCollaborator, removeCollaborator } from "@/lib/api/shops";
import { getUserProfile } from "@/lib/api/users";
import { translateApiError } from "@/lib/i18n/errors";
import type { Shop, ShopCollaborator } from "@/types/api";

function Person({
  name,
  me,
  picture,
  line,
  children,
}: {
  name: string;
  me: boolean;
  picture: string | null;
  line: string;
  children?: React.ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <li className="flex flex-wrap items-center gap-x-3.5 gap-y-2 border-t border-line py-[18px] last:pb-0">
      <UserAvatar name={name} avatarUrl={picture} />
      <span className="min-w-0 flex-1 basis-40">
        <span className="block font-semibold wrap-break-word">{me ? t.shops.you.replace("{name}", name) : name}</span>
        <span className="block text-sm wrap-break-word text-ink2">{line}</span>
      </span>
      {children}
    </li>
  );
}

/** Who runs the shop. Only the owner invites and removes people; the others see who they work with. */
export function ShopTeam({ shop }: { shop: Shop }) {
  const { t, fmt } = useLanguage();
  const { user } = useAuth();
  const owner = shop.owner_id === user?.id;
  const [team, setTeam] = useState<ShopCollaborator[] | null>(null);
  const [boss, setBoss] = useState<{ full_name: string; avatar_url: string | null } | null>(null);
  const [failed, setFailed] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const load = useCallback(
    () =>
      getCollaborators(shop.id).then(
        (found) => {
          setTeam(found);
          setFailed(false);
        },
        () => setFailed(true),
      ),
    [shop.id],
  );
  useEffect(() => {
    load();
    getUserProfile(shop.owner_id).then(setBoss, () => {});
  }, [load, shop.owner_id]);

  const invite = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError(t.fieldErrors.email);
    setBusy(true);
    setError(undefined);
    try {
      const person = await inviteCollaborator(shop.id, email.trim());
      setEmail("");
      toast.success(t.shops.inviteSent.replace("{name}", person.user_full_name));
      await load();
    } catch (err) {
      setError(translateApiError(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel id="team" className="scroll-mt-28">
      <h2 className="t-h3">{t.shops.teamTitle}</h2>
      <p className="mt-1 text-ink2">{owner ? t.shops.teamHint : t.shops.teamHintMember}</p>
      {owner && (
        <form onSubmit={invite} noValidate className="mt-5">
          <FormField label={t.shops.inviteLabel} htmlFor="invite_email" error={error}>
            <div className="flex flex-wrap gap-2.5">
              <Input
                id="invite_email"
                type="email"
                inputMode="email"
                autoComplete="off"
                placeholder={t.shops.inviteEmailPlaceholder}
                value={email}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "invite_email-error" : undefined}
                onChange={(e) => setEmail(e.target.value)}
                className="flex-1 basis-56"
              />
              <Button type="submit" variant="outline" loading={busy} className="max-md:w-full">
                {!busy && <Send aria-hidden="true" />}
                {t.shops.inviteButton}
              </Button>
            </div>
          </FormField>
        </form>
      )}
      {failed && !team ? (
        <ErrorState onRetry={load} className="px-0 md:px-0" />
      ) : !team ? (
        <Skeleton className="mt-5 h-28 rounded-xl" />
      ) : (
        <ul className="mt-5">
          {boss && <Person name={boss.full_name} me={owner} picture={boss.avatar_url} line={t.shops.owner} />}
          {team.map((c) => {
            const pending = c.status === "pending";
            return (
              <Person
                key={c.id}
                name={c.user_full_name}
                me={c.user_id === user?.id}
                picture={c.user_avatar_url}
                line={`${c.user_email} · ${
                  pending
                    ? t.shops.invitedOn.replace("{date}", fmt.date(c.created_at))
                    : t.shops.memberSince.replace("{date}", fmt.date(c.responded_at ?? c.created_at))
                }`}
              >
                {pending && (
                  <Status tone="warn" icon={Clock3}>
                    {t.shops.pendingStatus}
                  </Status>
                )}
                {owner && (
                  <ConfirmButton
                    variant="ghost"
                    size="sm"
                    title={t.shops.removeTitle.replace("{name}", c.user_full_name)}
                    body={t.shops.removeBody}
                    action={pending ? t.shops.cancelInvite : t.common.remove}
                    onConfirm={async () => {
                      await removeCollaborator(shop.id, c.id);
                      toast.success(t.shops.removed.replace("{name}", c.user_full_name));
                      await load();
                    }}
                  >
                    {pending ? t.shops.cancelInvite : t.common.remove}
                  </ConfirmButton>
                )}
              </Person>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
