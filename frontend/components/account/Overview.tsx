"use client";

import {
  BellRing,
  Bookmark,
  CircleCheck,
  Handshake,
  MessageCircle,
  Plus,
  RefreshCw,
  Store,
  Tag,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { ListingCard } from "@/components/listings/ListingCard";
import { daysLeft, endsSoon, useListingMoves } from "@/components/listings/ListingStatus";
import { Button, ButtonLink } from "@/components/ui/button";
import { DayChart } from "@/components/ui/day-chart";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { IconTile } from "@/components/ui/icon-tile";
import { MoreLink } from "@/components/ui/more-link";
import { PageTitle } from "@/components/ui/page-title";
import { Panel, SectionHeading } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartImage } from "@/components/ui/SmartImage";
import { Stars } from "@/components/ui/stars";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useConversations } from "@/hooks/useConversations";
import { useMyListings } from "@/hooks/useMyListings";
import { getActivity, getDashboardStats } from "@/lib/api/dashboard";
import { getMyShopInvites } from "@/lib/api/shops";
import { getUserProfile } from "@/lib/api/users";
import { otherSide } from "@/lib/chat";
import type { ActivityPoint, DashboardStats, Listing, Rating, ShopInvite } from "@/types/api";

/** The most of one kind that the overview shows. */
const EACH = 3;

function Row({ picture, title, text, children }: { picture: React.ReactNode; title: string; text: string; children: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-x-3.5 gap-y-1.5 border-t border-line px-[18px] py-3.5 first:border-t-0 md:grid-cols-[3rem_minmax(0,1fr)_auto] md:gap-x-4 md:px-7">
      <span className="self-start max-md:row-span-2 md:self-center">{picture}</span>
      <span className="min-w-0">
        <span className="block leading-snug font-semibold wrap-break-word">{title}</span>
        <span className="line-clamp-2 wrap-break-word text-ink2">{text}</span>
      </span>
      <span className="justify-self-start max-md:mt-1">{children}</span>
    </li>
  );
}

const photo = (listing: Listing) => (
  <span className="block size-11 overflow-hidden rounded-lg md:size-12">
    <SmartImage src={listing.images[0]?.image_url} alt="" sizes="48px" />
  </span>
);

function RenewRow({ listing, onChange }: { listing: Listing; onChange: (listing: Listing) => void }) {
  const { t, fmt } = useLanguage();
  const { busy, renew } = useListingMoves(listing, onChange);
  return (
    <Row
      picture={photo(listing)}
      title={fmt.count(daysLeft(listing) ?? 0, t.dashboard.comesDown).replace("{title}", listing.title)}
      text={t.dashboard.comesDownHint}
    >
      <Button variant="outline" size="sm" loading={!!busy} onClick={renew}>
        {!busy && <RefreshCw aria-hidden="true" />}
        {t.dashboard.renewShort}
      </Button>
    </Row>
  );
}

/** What somebody else is waiting for, or what runs out if nothing is done. */
function Waiting({ listings, patch }: { listings: Listing[] | null; patch: (listings: Listing[]) => void }) {
  const { t, fmt } = useLanguage();
  const { items: chats, failed } = useConversations();
  const [invites, setInvites] = useState<ShopInvite[] | null>(null);
  useEffect(() => {
    getMyShopInvites().then(setInvites, () => setInvites([]));
  }, []);

  const unread = (chats ?? []).filter((c) => c.unread_count > 0);
  const ending = (listings ?? []).filter(endsSoon).sort((a, b) => a.expires_at!.localeCompare(b.expires_at!));
  const asked = (listings ?? []).filter((l) => l.status === "out_of_stock" && l.restock_request_count);
  const total = unread.length + ending.length + asked.length + (invites?.length ?? 0);
  const ready = listings && invites && (chats || failed);

  return (
    <Panel aria-labelledby="waiting" className="overflow-hidden p-0 md:p-0">
      <div className="flex min-h-[62px] items-center justify-between gap-4 px-[18px] pt-4 pb-1.5 md:px-7 md:pt-5">
        <h2 id="waiting" className="t-h3">
          {t.dashboard.waiting}
        </h2>
        {total > 0 && (
          <span className="inline-flex min-h-7 items-center rounded-sm bg-flower-soft px-2.5 pt-0.5 text-sm font-[580] text-flower-ink">
            {fmt.count(total, t.dashboard.things)}
          </span>
        )}
      </div>
      {total > 0 ? (
        <ul className="pb-2">
          {unread.slice(0, EACH).map((chat) => {
            const other = otherSide(chat);
            return (
              <Row
                key={chat.id}
                picture={<UserAvatar shop={other.shop} name={other.name} avatarUrl={other.picture} className="size-11 md:size-12" />}
                title={t.dashboard.wroteAbout.replace("{name}", other.name).replace("{title}", chat.listing.title)}
                text={chat.last_message_preview ?? ""}
              >
                <ButtonLink size="sm" href={`/inbox/${chat.id}`}>
                  {t.dashboard.reply}
                </ButtonLink>
              </Row>
            );
          })}
          {ending.slice(0, EACH).map((listing) => (
            <RenewRow key={listing.id} listing={listing} onChange={(next) => patch([next])} />
          ))}
          {asked.slice(0, EACH).map((listing) => (
            <Row
              key={listing.id}
              picture={<IconTile icon={BellRing} tone="warn" className="md:size-12" />}
              title={fmt.count(listing.restock_request_count!, t.dashboard.askedFor).replace("{title}", listing.title)}
              text={t.dashboard.askedForHint}
            >
              <ButtonLink variant="outline" size="sm" href="/dashboard/listings?status=out_of_stock">
                {t.dashboard.look}
              </ButtonLink>
            </Row>
          ))}
          {invites?.slice(0, EACH).map((invite) => (
            <Row
              key={invite.id}
              picture={<IconTile icon={Store} tone="info" className="md:size-12" />}
              title={t.dashboard.wantsYou.replace("{shop}", invite.shop_name)}
              text={t.shops.invitedBy.replace("{name}", invite.invited_by_name)}
            >
              <ButtonLink variant="outline" size="sm" href="/shops/invites">
                {t.shops.seeInvite}
              </ButtonLink>
            </Row>
          ))}
        </ul>
      ) : ready ? (
        <p className="flex items-center gap-2.5 px-[18px] pt-1 pb-6 text-ink2 md:px-7">
          <CircleCheck className="size-[22px] shrink-0 text-leaf" aria-hidden="true" />
          {t.dashboard.nothingWaiting}
        </p>
      ) : (
        <Skeleton className="mx-[18px] mt-1 mb-6 h-16 rounded-xl md:mx-7" />
      )}
    </Panel>
  );
}

function Tile({ href, value, icon: Icon, label }: { href: string; value: string; icon: LucideIcon; label: string }) {
  return (
    <Link
      href={href}
      className="rounded-[20px] bg-surface px-4 pt-4 pb-3 transition-shadow hover:shadow-[inset_0_0_0_1.5px_var(--ctl)] md:px-[22px] md:pt-5 md:pb-4"
    >
      <span className="t-figure block text-[2rem] md:text-[2.375rem]">{value}</span>
      <span className="mt-1 flex items-center gap-2 text-ink2">
        <Icon className="-mt-0.5 size-[19px] shrink-0" aria-hidden="true" />
        {label}
      </span>
    </Link>
  );
}

function Reputation({ stats, reviews }: { stats: DashboardStats; reviews: Rating[] }) {
  const { t, fmt } = useLanguage();
  const { user } = useAuth();
  return (
    <Panel className="flex flex-col gap-3.5">
      <h2 className="t-h3">{t.dashboard.reputation}</h2>
      {stats.average_rating !== null && stats.rating_count > 0 ? (
        <>
          <div className="flex items-center gap-3.5">
            <span className="t-figure text-[2.875rem]">{fmt.rating(stats.average_rating)}</span>
            <span>
              <Stars
                value={stats.average_rating}
                label={t.ratings.outOfFive.replace("{n}", fmt.rating(stats.average_rating))}
                className="[&_svg]:size-5"
              />
              <span className="block text-ink2">{fmt.count(stats.rating_count, t.counts.ratings)}</span>
            </span>
          </div>
          {reviews
            .filter((r) => r.review_text)
            .slice(0, 2)
            .map((review) => (
              <blockquote key={review.id} className="border-t border-line pt-3.5">
                <p className="line-clamp-3 wrap-break-word">“{review.review_text}”</p>
                <footer className="mt-1.5 text-sm text-ink2">
                  {review.rater.full_name}, {fmt.date(review.created_at)}
                </footer>
              </blockquote>
            ))}
          <MoreLink href={`/profile/${user?.id}`} className="mt-auto self-start">
            {t.dashboard.allRatings}
          </MoreLink>
        </>
      ) : (
        <>
          <p className="text-ink2">{t.dashboard.noRatings}</p>
          <MoreLink href={`/profile/${user?.id}`} className="mt-auto self-start">
            {t.nav.viewProfile}
          </MoreLink>
        </>
      )}
    </Panel>
  );
}

/** The first page of an account: what to do now, then how it is going. */
export function Overview() {
  const { t, fmt } = useLanguage();
  const { user } = useAuth();
  const { listings, failed, load, patch } = useMyListings();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [activity, setActivity] = useState<ActivityPoint[] | null>(null);
  const [reviews, setReviews] = useState<Rating[]>([]);
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    getDashboardStats().then(setStats, () => {});
    getActivity(30).then(setActivity, () => {});
    getUserProfile(userId).then((profile) => setReviews(profile.recent_ratings), () => {});
  }, [userId]);

  if (failed && !listings) return <ErrorState onRetry={load} />;

  const sell = (
    <ButtonLink href="/listings/new">
      <Plus aria-hidden="true" />
      {t.nav.sell}
    </ButtonLink>
  );
  return (
    <>
      <PageTitle action={<span className="max-md:hidden">{sell}</span>}>
        {t.dashboard.hello.replace("{name}", user?.full_name.split(" ")[0] ?? "")}
      </PageTitle>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
        <Waiting listings={listings} patch={patch} />
        {stats ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Tile
              href="/dashboard/listings?status=active"
              value={fmt.number(stats.active_listings)}
              icon={Tag}
              label={t.dashboard.activeListings}
            />
            <Tile
              href="/dashboard/listings?status=sold"
              value={fmt.number(stats.sold_listings)}
              icon={Handshake}
              label={t.statuses.sold}
            />
            <Tile href="/inbox" value={fmt.number(stats.conversations)} icon={MessageCircle} label={t.dashboard.chats} />
            <Tile href="/dashboard/saved" value={fmt.number(stats.saved_count)} icon={Bookmark} label={t.nav.saved} />
          </div>
        ) : (
          <Skeleton className="h-28 rounded-[20px]" />
        )}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
          <Panel>
            {activity ? (
              <DayChart title={t.dashboard.posted} points={activity} text={t.counts.listings} />
            ) : (
              <Skeleton className="h-72 rounded-xl" />
            )}
          </Panel>
          {stats ? <Reputation stats={stats} reviews={reviews} /> : <Skeleton className="h-48 rounded-3xl" />}
        </div>
      </div>
      <section className="mt-11">
        <SectionHeading
          title={t.dashboard.latest}
          action={
            !!listings?.length && (
              <MoreLink href="/dashboard/listings">
                {t.dashboard.allCount.replace("{n}", fmt.number(listings.length))}
              </MoreLink>
            )
          }
        />
        {!listings ? (
          <Skeleton className="h-64 rounded-3xl" />
        ) : listings.length ? (
          <div className="cards cards-slide">
            {listings.slice(0, 4).map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        ) : (
          <EmptyState icon={Tag} title={t.dashboard.noListings} description={t.dashboard.noListingsBody} action={sell} />
        )}
      </section>
    </>
  );
}
