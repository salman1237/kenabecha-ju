"use client";

import { ArrowRight, ExternalLink, LogOut, Mail, Newspaper, Plus, SquarePen, Store, Tag, UserPlus, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { ButtonLink } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageTitle } from "@/components/ui/page-title";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { Rate } from "@/components/ui/stars";
import { tones } from "@/components/ui/status";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { getMyPosts } from "@/lib/api/posts";
import { getCollaborators, getMyShopInvites, getMyShops, leaveShop } from "@/lib/api/shops";
import { cn } from "@/lib/utils";
import type { Post, Shop, ShopCollaborator, ShopInvite } from "@/types/api";

/** A number that leads to what it counts. */
function Stat({ href, icon: Icon, value, label, note }: { href: string; icon: LucideIcon; value: string; label: string; note?: string }) {
  return (
    <Link
      href={href}
      className="flex min-w-0 flex-col rounded-xl bg-page px-4 pt-4 pb-3.5 transition-shadow hover:shadow-[inset_0_0_0_1.5px_var(--ctl)] md:px-[18px]"
    >
      <span className="t-figure text-[1.625rem]">{value}</span>
      <span className="mt-1.5 flex items-center gap-1.5 text-ink2">
        <Icon className="-mt-0.5 size-[18px] shrink-0" aria-hidden="true" />
        {label}
      </span>
      {note && <span className="mt-1 text-sm font-semibold text-flower-ink">{note}</span>}
    </Link>
  );
}

function ShopPanel({ shop, onLeft }: { shop: Shop; onLeft: () => void }) {
  const { t, fmt } = useLanguage();
  const { user } = useAuth();
  const owner = shop.owner_id === user?.id;
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [team, setTeam] = useState<ShopCollaborator[] | null>(null);

  useEffect(() => {
    // Two extra numbers. Without them the card is still complete.
    getMyPosts(shop.id).then(setPosts, () => {});
    getCollaborators(shop.id).then(setTeam, () => {});
  }, [shop.id]);

  const waiting = posts?.filter((p) => p.status === "pending").length ?? 0;
  const invited = team?.filter((c) => c.status === "pending").length ?? 0;
  const edit = `/shops/dashboard/${shop.id}`;

  return (
    <Panel aria-labelledby={`shop-${shop.id}`} className="grid gap-[22px]">
      <div className="flex flex-wrap items-center gap-x-[18px] gap-y-3.5">
        <UserAvatar
          shop
          name={shop.shop_name}
          avatarUrl={shop.logo_url}
          className="size-14 rounded-[16px] text-xl md:size-[72px] md:rounded-[20px] md:text-2xl"
        />
        <div className="min-w-0 flex-1 basis-44">
          <h2 id={`shop-${shop.id}`} className="t-h3 wrap-break-word md:text-2xl">
            {shop.shop_name}
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-3.5 gap-y-1">
            <span
              className={cn(
                "inline-flex min-h-7 items-center rounded-sm px-2.5 pt-0.5 text-sm leading-none font-[580]",
                owner ? tones.ok : tones.info,
              )}
            >
              {owner ? t.shops.owned : t.shops.helped}
            </span>
            {shop.average_rating !== null && shop.rating_count > 0 && (
              <Rate>
                {fmt.rating(shop.average_rating)}{" "}
                <span className="font-normal text-ink2">({fmt.number(shop.rating_count)})</span>
              </Rate>
            )}
          </p>
        </div>
        <ButtonLink href={`/listings/new?shop_id=${shop.id}`} className="max-md:w-full">
          <Plus aria-hidden="true" />
          {t.shops.addListing}
        </ButtonLink>
      </div>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-3">
        <Stat
          href={`/dashboard/listings?shop=${shop.id}`}
          icon={Tag}
          value={fmt.number(shop.listing_count)}
          label={t.shops.statListings}
        />
        <Stat
          href={`/shops/${shop.slug}`}
          icon={Users}
          value={fmt.number(shop.follower_count)}
          label={t.shops.statFollowers}
        />
        <Stat
          href={`/shops/dashboard/posts?shop_id=${shop.id}`}
          icon={Newspaper}
          value={posts ? fmt.number(posts.length) : "–"}
          label={t.shops.statPosts}
          note={waiting ? fmt.count(waiting, t.shops.waiting) : undefined}
        />
        <Stat
          href={`${edit}#team`}
          icon={UserPlus}
          // The owner is on the team too.
          value={team ? fmt.number(team.length - invited + 1) : "–"}
          label={t.shops.statTeam}
          note={invited ? fmt.count(invited, t.shops.invitesPending) : undefined}
        />
      </div>
      <div className="-mx-3 -mb-2 flex flex-wrap gap-1">
        <ButtonLink variant="ghost" size="sm" href={`/shops/${shop.slug}`}>
          <ExternalLink aria-hidden="true" />
          {t.shops.viewPage}
        </ButtonLink>
        <ButtonLink variant="ghost" size="sm" href={edit}>
          <SquarePen aria-hidden="true" />
          {owner ? t.shops.editAndTeam : t.shops.edit}
        </ButtonLink>
        {!owner && (
          <ConfirmButton
            variant="ghost"
            size="sm"
            title={t.shops.leaveTitle.replace("{name}", shop.shop_name)}
            body={t.shops.leaveBody}
            action={t.shops.leave}
            onConfirm={async () => {
              await leaveShop(shop.id);
              toast.success(t.shops.left.replace("{name}", shop.shop_name));
              onLeft();
            }}
          >
            <LogOut aria-hidden="true" />
            {t.shops.leave}
          </ConfirmButton>
        )}
      </div>
    </Panel>
  );
}

/** Every shop that a person owns or helps to run. */
export function MyShops() {
  const { t } = useLanguage();
  const [shops, setShops] = useState<Shop[] | null>(null);
  const [invites, setInvites] = useState<ShopInvite[]>([]);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    getMyShops().then(
      (found) => {
        setShops(found);
        setFailed(false);
      },
      () => setFailed(true),
    );
    getMyShopInvites().then(setInvites, () => {});
  }, []);
  useEffect(load, [load]);

  const open = (
    <ButtonLink href="/shops/dashboard/new" variant={shops?.length ? "outline" : "default"}>
      <Store aria-hidden="true" />
      {t.shops.openTitle}
    </ButtonLink>
  );
  return (
    <>
      <PageTitle action={!!shops?.length && open}>{t.shops.myShops}</PageTitle>
      <div className="grid gap-5">
        {invites.map((invite) => (
          <Link
            key={invite.id}
            href="/shops/invites"
            className="group/invite flex min-h-[58px] animate-rise items-center gap-3.5 rounded-2xl bg-sky-soft px-5 py-3"
          >
            <Mail className="size-[22px] shrink-0 text-sky" aria-hidden="true" />
            <span className="min-w-0 flex-1 font-semibold">
              {t.shops.inviteBanner.replace("{name}", invite.invited_by_name).replace("{shop}", invite.shop_name)}
            </span>
            <span className="inline-flex shrink-0 items-center gap-1.5 font-semibold max-md:sr-only">
              {t.shops.seeInvite}
            </span>
            <ArrowRight
              className="size-[19px] shrink-0 transition-transform duration-200 ease-snap group-hover/invite:translate-x-1"
              aria-hidden="true"
            />
          </Link>
        ))}
        {shops ? (
          shops.length ? (
            shops.map((shop) => <ShopPanel key={shop.id} shop={shop} onLeft={load} />)
          ) : (
            <EmptyState icon={Store} title={t.shops.noneMine} description={t.shops.noneMineBody} action={open} />
          )
        ) : failed ? (
          <ErrorState title={t.shops.failed} onRetry={load} />
        ) : (
          <div className="grid gap-5" aria-busy="true" aria-label={t.common.loading}>
            <Skeleton className="h-72 rounded-3xl" />
            <Skeleton className="h-72 rounded-3xl" />
          </div>
        )}
      </div>
    </>
  );
}
