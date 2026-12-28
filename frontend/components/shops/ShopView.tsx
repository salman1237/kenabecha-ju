"use client";

import { CircleCheck, Megaphone, Package, Star } from "lucide-react";
import { useEffect, useState } from "react";

import { MoreListings } from "@/components/listings/MoreListings";
import { PostRow } from "@/components/posts/PostCard";
import { RatingForm } from "@/components/ratings/RatingForm";
import { Review } from "@/components/ratings/Review";
import { ReportButton } from "@/components/ReportButton";
import { FollowButton } from "@/components/shops/FollowButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/panel";
import { ShareButton } from "@/components/ui/ShareButton";
import { SmartImage } from "@/components/ui/SmartImage";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { getShopPosts } from "@/lib/api/posts";
import { getShopReviews, getShopStats } from "@/lib/api/shops";
import { shopListings } from "@/lib/browse";
import { categoryName } from "@/lib/categories";
import type { Listing, Page, Post, Rating, Shop, ShopStats } from "@/types/api";

/** The wide picture on top: the shop's own, or else what it sells. */
function Cover({ shop, listings }: { shop: Shop; listings: Listing[] }) {
  const photos = listings.flatMap((l) => l.images[0]?.image_url ?? []).slice(0, 4);
  return (
    <div className="flex h-[150px] gap-1 overflow-hidden bg-pad md:h-[300px]" aria-hidden="true">
      {shop.cover_url ? (
        <SmartImage src={shop.cover_url} alt="" eager sizes="100vw" />
      ) : (
        photos.map((src, i) => (
          <span key={src} className={`min-w-0 flex-1 ${i === 3 ? "max-md:hidden" : ""}`}>
            <SmartImage src={src} alt="" eager sizes="(max-width: 820px) 34vw, 480px" />
          </span>
        ))
      )}
    </div>
  );
}

const Fact = ({ children }: { children: string }) => {
  // The number is the loud part, wherever a language puts it.
  const [, before, number, after] = /^(\D*)([\d০-৯.,]+)(.*)$/.exec(children) ?? [];
  if (!number) return <span>{children}</span>;
  return (
    <span className="whitespace-nowrap">
      {before}
      <b className="t-num text-[1.5625rem] leading-none font-bold">{number}</b>
      {after}
    </span>
  );
};

export function ShopView({
  shop,
  listings,
  first,
}: {
  shop: Shop;
  listings: Page<Listing>;
  first: { stats: ShopStats | null; posts: Post[]; reviews: Rating[] };
}) {
  const { t, fmt } = useLanguage();
  const { user } = useAuth();
  const [stats, setStats] = useState(first.stats);
  const [posts, setPosts] = useState(first.posts);
  const [reviews, setReviews] = useState(first.reviews);
  const [rated, setRated] = useState(false);

  // What depends on who is looking: whether they follow it, what they may rate, and posts that only the team sees.
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    getShopStats(shop.slug).then(setStats).catch(() => {});
    getShopPosts(shop.id).then(setPosts).catch(() => {});
  }, [userId, shop.id, shop.slug]);

  const onRated = () => {
    setRated(true);
    getShopStats(shop.slug).then(setStats).catch(() => {});
    getShopReviews(shop.slug).then(setReviews).catch(() => {});
  };
  const onFollow = (following: boolean) =>
    setStats((last) => last && { ...last, is_following: following, followers: last.followers + (following ? 1 : -1) });

  const named = (text: string) => text.replace("{name}", shop.shop_name);
  const mayRate = !rated && stats?.rateable_listing;

  return (
    <>
      <Cover shop={shop} listings={listings.items} />
      <div className="wrap pb-16 md:pb-22">
        <div className="relative -mt-[46px] flex flex-wrap items-end gap-x-6.5 gap-y-3 md:-mt-16">
          <UserAvatar
            shop
            name={shop.shop_name}
            avatarUrl={shop.logo_url}
            sizes="148px"
            className="size-[92px] rounded-3xl text-[2.375rem] shadow-[0_0_0_5px_var(--bg)] md:size-[148px] md:rounded-[32px] md:text-[3.625rem] md:shadow-[0_0_0_7px_var(--bg)]"
          />
          <div className="min-w-0 flex-[1_1_300px] max-md:basis-full md:pt-19">
            <h1 className="t-h1 wrap-break-word">{shop.shop_name}</h1>
            {shop.shop_type && <p className="mt-1 text-ink2">{categoryName(shop.shop_type, t)}</p>}
          </div>
          <div className="flex gap-2">
            <FollowButton
              shop={shop}
              following={stats?.is_following}
              onChange={onFollow}
              variant="default"
              size="default"
            />
            <ShareButton
              iconOnly
              title={shop.shop_name}
              text={named(t.shops.shareText)}
              className="size-[50px] rounded-lg"
            />
            {user?.id !== shop.owner_id && (
              <ReportButton
                iconOnly
                targetType="shop"
                targetId={shop.id}
                label={t.shops.reportShop}
                className="size-[50px] rounded-lg"
              />
            )}
          </div>
        </div>

        <div className="mt-6 grid gap-x-16 gap-y-5 md:mt-7 lg:grid-cols-2">
          {shop.description && (
            <p className="max-w-[62ch] text-lg wrap-break-word whitespace-pre-line">{shop.description}</p>
          )}
          <p className="flex flex-wrap items-baseline gap-x-8 gap-y-2 self-start text-ink2 [&_b]:text-ink">
            {stats?.average_rating ? (
              <span className="whitespace-nowrap">
                <b className="t-num mr-1.5 text-[1.5625rem] leading-none font-bold">{fmt.rating(stats.average_rating)}</b>
                {fmt.count(stats.review_count, t.counts.fromRatings)}
              </span>
            ) : (
              <span>{t.shops.noRatingsYet}</span>
            )}
            <Fact>{fmt.count(listings.total, t.counts.listings)}</Fact>
            {stats && <Fact>{fmt.count(stats.followers, t.counts.followers)}</Fact>}
            {!!stats?.sold_count && <Fact>{fmt.count(stats.sold_count, t.counts.sold)}</Fact>}
          </p>
        </div>

        {mayRate && (
          <RatingForm
            key={mayRate.id}
            listingId={mayRate.id}
            name={shop.shop_name}
            title={t.shops.howWas.replace("{title}", mayRate.title)}
            hint={t.shops.howWasBody}
            className="mt-8 bg-pollen-soft md:p-7"
            onSuccess={onRated}
          />
        )}
        {rated && (
          <Panel as="div" className="mt-8 animate-popin bg-leaf-soft">
            <p role="status" className="flex items-center gap-2.5 font-semibold text-leaf">
              <CircleCheck className="size-6 shrink-0" aria-hidden="true" />
              {t.ratings.thanks}
            </p>
          </Panel>
        )}

        <Tabs defaultValue="listings" className="mt-7 gap-0 md:mt-9">
          <TabsList aria-label={shop.shop_name}>
            {(
              [
                ["listings", t.shops.listingsTab, listings.total],
                ["posts", t.shops.postsTab, posts.length],
                ["reviews", t.shops.reviewsTab, stats?.review_count ?? reviews.length],
              ] as const
            ).map(([value, label, n]) => (
              <TabsTrigger key={value} value={value}>
                {label}
                <span className="font-normal text-ink2">{fmt.number(n)}</span>
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="listings" className="pt-7 md:pt-8">
            <h2 className="sr-only">{t.shops.onShelf}</h2>
            {listings.items.length ? (
              <MoreListings first={listings} query={shopListings(shop.id)} className="cards-big" />
            ) : (
              <EmptyState icon={Package} title={t.shops.noActiveListings} description={named(t.shops.nothingOnSaleBody)} />
            )}
          </TabsContent>

          <TabsContent value="posts" className="pt-7 md:pt-8">
            <h2 className="sr-only">{t.shops.postsTab}</h2>
            {posts.length ? (
              <div className="grid max-w-[820px] gap-4">
                {posts.map((post) => (
                  <PostRow key={post.id} post={post} />
                ))}
              </div>
            ) : (
              <EmptyState icon={Megaphone} title={t.shops.noPosts} description={named(t.shops.noPostsBody)} />
            )}
          </TabsContent>

          <TabsContent value="reviews" className="pt-7 md:pt-8">
            <h2 className="sr-only">{t.shops.reviewsTab}</h2>
            {reviews.length ? (
              <ul className="grid gap-4 md:grid-cols-2">
                {reviews.map((review) => (
                  <li key={review.id} className="rounded-[20px] bg-surface p-5 md:p-[22px]">
                    <Review review={review} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={Star} title={t.shops.noReviews} description={t.shops.noReviewsBody} />
            )}
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}
