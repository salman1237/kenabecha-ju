"use client";

import { Check, Mail, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageTitle } from "@/components/ui/page-title";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useLanguage } from "@/context/LanguageContext";
import { getMyShopInvites, respondToShopInvite } from "@/lib/api/shops";
import { translateApiError } from "@/lib/i18n/errors";
import type { ShopInvite } from "@/types/api";

/** Shops that ask this person to help. Says what that means before they answer. */
export function ShopInvites() {
  const { t, fmt } = useLanguage();
  const [invites, setInvites] = useState<ShopInvite[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    getMyShopInvites().then(
      (found) => {
        setInvites(found);
        setFailed(false);
      },
      () => setFailed(true),
    );
  }, []);
  useEffect(load, [load]);

  const answer = async (invite: ShopInvite, accept: boolean) => {
    setBusy(invite.id + accept);
    try {
      await respondToShopInvite(invite.id, accept);
      setInvites((before) => before?.filter((i) => i.id !== invite.id) ?? null);
      toast.success(accept ? t.shops.inviteAccepted : t.shops.inviteDeclined);
    } catch (err) {
      toast.error(translateApiError(err, t));
    } finally {
      setBusy(null);
    }
  };

  const list = (title: string, rows: string[], allowed: boolean) => (
    <div>
      <h3 className="font-semibold">{title}</h3>
      <ul className="mt-2 grid gap-2.5">
        {rows.map((row) => (
          <li key={row} className="flex gap-2.5">
            {allowed ? (
              <Check className="mt-0.5 size-5 shrink-0 text-leaf" aria-hidden="true" />
            ) : (
              <X className="mt-0.5 size-5 shrink-0 text-ink2" aria-hidden="true" />
            )}
            {row}
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <>
      <PageTitle back={{ href: "/shops/dashboard", label: t.shops.myShops }}>{t.shops.invitesTitle}</PageTitle>
      <div className="grid max-w-[720px] gap-5">
        {invites ? (
          invites.length ? (
            invites.map((invite) => (
              <Panel key={invite.id} as="article" className="grid gap-6">
                <div className="flex items-center gap-[18px]">
                  <UserAvatar
                    shop
                    name={invite.shop_name}
                    avatarUrl={invite.shop_logo_url}
                    className="size-14 rounded-[16px] text-xl md:size-[72px] md:rounded-[20px] md:text-2xl"
                  />
                  <div className="min-w-0">
                    <h2 className="t-h3 wrap-break-word md:text-2xl">{invite.shop_name}</h2>
                    <p>{t.shops.invitedBy.replace("{name}", invite.invited_by_name)}</p>
                    <p className="text-sm text-ink2">{fmt.relativeTime(invite.created_at)}</p>
                  </div>
                </div>
                <div className="grid gap-6 md:grid-cols-2">
                  {list(t.shops.youCan, [t.shops.canListings, t.shops.canAnswer, t.shops.canPosts], true)}
                  {list(t.shops.onlyOwnerCan, [t.shops.canTeam, t.shops.canDelete], false)}
                </div>
                <div className="flex flex-wrap gap-3">
                  <Button disabled={!!busy} loading={busy === `${invite.id}true`} onClick={() => answer(invite, true)}>
                    {t.shops.acceptInvite}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={!!busy}
                    loading={busy === `${invite.id}false`}
                    onClick={() => answer(invite, false)}
                  >
                    {t.shops.declineInvite}
                  </Button>
                  <ButtonLink variant="ghost" href={`/shops/${invite.shop_slug}`}>
                    {t.shops.viewPage}
                  </ButtonLink>
                </div>
              </Panel>
            ))
          ) : (
            <EmptyState
              icon={Mail}
              title={t.shops.noInvites}
              description={t.shops.noInvitesBody}
              action={
                <ButtonLink variant="outline" href="/shops/dashboard">
                  {t.shops.toMine}
                </ButtonLink>
              }
            />
          )
        ) : failed ? (
          <ErrorState onRetry={load} />
        ) : (
          <Skeleton className="h-80 rounded-3xl" />
        )}
      </div>
    </>
  );
}
