"use client";

import { ArrowLeft, EyeOff } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { ListingPrice } from "@/components/listings/ListingPrice";
import { PostBy } from "@/components/posts/PostCard";
import { FollowButton } from "@/components/shops/FollowButton";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Panel } from "@/components/ui/panel";
import { ShareButton } from "@/components/ui/ShareButton";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartImage } from "@/components/ui/SmartImage";
import { Rate } from "@/components/ui/stars";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { ApiError } from "@/lib/api/client";
import { getPost } from "@/lib/api/posts";
import { getShopBySlug, getShopStats } from "@/lib/api/shops";
import { postText } from "@/lib/postText";
import type { Post, Shop } from "@/types/api";

export function PostView({ post, shop }: { post: Post; shop: Shop | null }) {
  const { t, fmt } = useLanguage();
  const { user } = useAuth();
  const [following, setFollowing] = useState<boolean | null>(null);
  const { images, listings } = post;

  const userId = user?.id;
  useEffect(() => {
    if (userId) getShopStats(post.shop.slug).then((stats) => setFollowing(stats.is_following)).catch(() => {});
  }, [userId, post.shop.slug]);

  return (
    <>
      <Link
        href="/posts"
        className="group/back inline-flex min-h-11 items-center gap-1.5 font-semibold text-ink2 hover:text-ink"
      >
        <ArrowLeft className="-mt-0.5 size-[19px] transition-transform duration-200 ease-snap group-hover/back:-translate-x-1" aria-hidden="true" />
        {t.posts.all}
      </Link>
      <div className="mt-2 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:gap-18">
        <article className="max-w-[760px] min-w-0">
          {post.status !== "published" && (
            <p className="mb-5 flex items-start gap-2.5 rounded-lg bg-pollen-soft px-4 py-3.5 font-medium">
              <EyeOff className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              {post.status === "pending" ? t.posts.pendingNote : t.posts.rejectedNote}
            </p>
          )}
          <h1 className="t-display text-[clamp(2.125rem,4.2vw,3.625rem)]! wrap-break-word">{post.title}</h1>
          <Link href={`/shops/${post.shop.slug}`} className="mt-4 mb-5 inline-flex min-h-11 items-center">
            <PostBy post={post} />
          </Link>
          {images.length > 0 && (
            <div className={images.length > 1 ? "grid grid-cols-2 gap-2.5 md:gap-3" : ""}>
              {images.map((image, i) => (
                <div
                  key={image.id}
                  className={
                    images.length === 1
                      ? "aspect-[3/2] overflow-hidden rounded-2xl"
                      : images.length % 2 && i === 0
                        ? "col-span-2 aspect-[2/1] overflow-hidden rounded-2xl"
                        : "aspect-square overflow-hidden rounded-2xl"
                  }
                >
                  <SmartImage src={image.image_url} alt="" eager={i < 2} sizes="(max-width: 820px) 100vw, 760px" />
                </div>
              ))}
            </div>
          )}
          <div className="mt-6 text-[1.15625rem] leading-[1.65] wrap-break-word [&_p]:min-h-[1em] [&_p+p]:mt-4">
            {postText(post.description_html)}
          </div>
          <ShareButton title={post.title} text={post.shop.shop_name} className="mt-7" />
        </article>

        <aside className="grid min-w-0 gap-5">
          {listings.length > 0 && (
            <Panel>
              <h2 className="t-h3 mb-3.5">{t.posts.inThis}</h2>
              <ul className="grid gap-3.5">
                {listings.map((listing) => (
                  <li key={listing.id}>
                    <Link href={`/listings/${listing.id}`} className="group/item flex items-center gap-3.5 rounded-lg">
                      <span className="block size-[84px] shrink-0 overflow-hidden rounded-[14px]">
                        <SmartImage src={listing.images[0]?.image_url} alt="" sizes="84px" />
                      </span>
                      <span className="grid min-w-0 justify-items-start gap-1.5">
                        <b className="t-h4 line-clamp-2 group-hover/item:underline">{listing.title}</b>
                        <ListingPrice listing={listing} size="xs" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          <Panel>
            <div className="flex items-center gap-3.5">
              <UserAvatar shop name={post.shop.shop_name} avatarUrl={post.shop.logo_url} className="size-[58px] text-[1.375rem]" />
              <div className="min-w-0">
                <h2 className="t-h4 wrap-break-word">{post.shop.shop_name}</h2>
                {shop?.average_rating != null && (
                  <Rate className="text-sm">
                    {fmt.rating(shop.average_rating)}
                    <span className="font-normal text-ink2">({fmt.number(shop.rating_count)})</span>
                  </Rate>
                )}
              </div>
            </div>
            <div className="mt-4.5 flex gap-2">
              <ButtonLink href={`/shops/${post.shop.slug}`} size="sm" className="flex-1">
                {t.listing.visitShop}
              </ButtonLink>
              {shop && (
                <FollowButton
                  shop={shop}
                  following={following}
                  onChange={setFollowing}
                  next={`/posts/${post.slug}`}
                  className="flex-1"
                />
              )}
            </div>
          </Panel>
        </aside>
      </div>
    </>
  );
}

/** A post that the world cannot see. Its own team and the admins can, so it is asked for again with their session. */
export function HiddenPost({ slug }: { slug: string }) {
  const { t } = useLanguage();
  const { user, isLoading } = useAuth();
  const [found, setFound] = useState<{ post: Post; shop: Shop | null } | "none" | "failed" | null>(null);
  const [round, setRound] = useState(0);

  const userId = user?.id;
  useEffect(() => {
    if (isLoading) return;
    let gone = false;
    getPost(slug)
      .then(async (post) => ({ post, shop: await getShopBySlug(post.shop.slug).catch(() => null) }))
      .catch((error) => (error instanceof ApiError && [403, 404].includes(error.status) ? "none" : "failed"))
      .then((answer) => {
        if (!gone) setFound(answer as typeof found);
      });
    return () => {
      gone = true;
    };
  }, [slug, isLoading, userId, round]);

  if (found === "none")
    return (
      <EmptyState
        icon={EyeOff}
        title={t.posts.notFound}
        description={t.posts.notFoundBody}
        action={<ButtonLink href="/posts">{t.posts.all}</ButtonLink>}
      />
    );
  if (found === "failed")
    return <ErrorState title={t.posts.failed} description={t.errors.network} onRetry={() => setRound(round + 1)} />;
  if (found) return <PostView {...found} />;
  return (
    <div className="max-w-[760px]">
      <Skeleton className="mt-6 h-14 w-4/5" />
      <Skeleton className="mt-5 h-9 w-56" />
      <Skeleton className="mt-6 aspect-[3/2] rounded-2xl" />
    </div>
  );
}
