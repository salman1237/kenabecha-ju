"use client";

import { CircleX, Clock3, Megaphone, Tag } from "lucide-react";
import Link from "next/link";

import { SmartImage } from "@/components/ui/SmartImage";
import { Status } from "@/components/ui/status";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useLanguage } from "@/context/LanguageContext";
import { plainPostText } from "@/lib/postText";
import { cn } from "@/lib/utils";
import type { Post } from "@/types/api";

const wholeCard =
  "outline-none after:absolute after:inset-0 after:rounded-[20px] focus-visible:after:outline-3 focus-visible:after:outline-offset-4 focus-visible:after:outline-sky";

/** Its own photo, or that of the first item it is about. */
function Photo({ post, sizes, eager }: { post: Post; sizes: string; eager?: boolean }) {
  return (
    <SmartImage
      src={post.images[0]?.image_url ?? post.listings[0]?.images[0]?.image_url}
      alt=""
      sizes={sizes}
      eager={eager}
      className="transition-transform duration-500 ease-glide group-hover/post:scale-[1.04]"
      fallback={
        <span className="grid h-full w-full place-items-center bg-pad text-on-pad2">
          <Megaphone className="size-10 stroke-[1.5]" aria-hidden="true" />
        </span>
      }
    />
  );
}

/** Which shop wrote it, and when. */
export function PostBy({ post }: { post: Post }) {
  const { fmt } = useLanguage();
  return (
    <span className="flex min-w-0 items-center gap-2.5 text-sm">
      <UserAvatar
        shop
        name={post.shop.shop_name}
        avatarUrl={post.shop.logo_url}
        className="size-[34px] rounded-[10px] text-sm"
      />
      <span className="min-w-0">
        <b className="font-semibold">{post.shop.shop_name}</b>{" "}
        <span className="text-ink2">{fmt.date(post.published_at ?? post.created_at)}</span>
      </span>
    </span>
  );
}

function Items({ post }: { post: Post }) {
  const { t, fmt } = useLanguage();
  if (!post.listings.length) return null;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-[580] text-leaf">
      <Tag className="size-[17px]" aria-hidden="true" />
      {fmt.count(post.listings.length, t.counts.items)}
    </span>
  );
}

/** What an admin has said about it. The world only sees posts that are out, so for those it says nothing. */
export function PostStatusChip({ post, always = false }: { post: Pick<Post, "status">; always?: boolean }) {
  const { t } = useLanguage();
  if (post.status === "pending")
    return (
      <Status tone="warn" icon={Clock3}>
        {t.postStatuses.pending}
      </Status>
    );
  if (post.status === "rejected")
    return (
      <Status tone="no" icon={CircleX}>
        {t.postStatuses.rejected}
      </Status>
    );
  return always ? (
    <Status tone="ok" icon={Megaphone}>
      {t.postStatuses.published}
    </Status>
  ) : null;
}

/** The newest post, across the whole page. */
export function LeadPost({ post }: { post: Post }) {
  return (
    <article className="group/post relative grid overflow-hidden rounded-3xl bg-surface md:grid-cols-[1.15fr_1fr] md:rounded-4xl">
      <span className="block h-[250px] overflow-hidden md:h-full md:min-h-[440px]">
        <Photo post={post} eager sizes="(max-width: 820px) 100vw, 700px" />
      </span>
      <div className="flex min-w-0 flex-col items-start justify-center gap-4 p-6 md:p-[clamp(1.5rem,4vw,3.5rem)]">
        <PostBy post={post} />
        <h2 className="t-h1 max-w-full wrap-break-word">
          <Link href={`/posts/${post.slug}`} className={cn(wholeCard, "after:rounded-3xl md:after:rounded-4xl")}>
            {post.title}
          </Link>
        </h2>
        <p className="t-lead line-clamp-4 wrap-break-word">{plainPostText(post.description_html)}</p>
        <Items post={post} />
      </div>
    </article>
  );
}

/** A post in the grid of all posts. */
export function PostCard({ post }: { post: Post }) {
  return (
    <article className="group/post relative flex min-w-0 flex-col">
      <span className="block aspect-[1/.74] overflow-hidden rounded-[20px]">
        <Photo post={post} sizes="(max-width: 700px) 100vw, 420px" />
      </span>
      <h2 className="t-h3 mt-4 wrap-break-word">
        <Link href={`/posts/${post.slug}`} className={wholeCard}>
          {post.title}
        </Link>
      </h2>
      <p className="mt-1.5 mb-3.5 line-clamp-2 wrap-break-word text-ink2">{plainPostText(post.description_html)}</p>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <PostBy post={post} />
        <Items post={post} />
      </div>
    </article>
  );
}

/** A post on the page of its own shop, where nobody has to be told whose it is. */
export function PostRow({ post }: { post: Post }) {
  const { fmt } = useLanguage();
  return (
    <article className="group/post relative grid grid-cols-[96px_minmax(0,1fr)] items-center gap-3.5 rounded-[20px] bg-surface p-3.5 md:grid-cols-[200px_minmax(0,1fr)] md:gap-[22px]">
      <span className="block aspect-[1/.8] overflow-hidden rounded-md">
        <Photo post={post} sizes="200px" />
      </span>
      <div className="min-w-0">
        <h3 className="t-h4 wrap-break-word">
          <Link href={`/posts/${post.slug}`} className={wholeCard}>
            {post.title}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 wrap-break-word text-ink2">{plainPostText(post.description_html)}</p>
        <p className="mt-2 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-sm text-ink2">
          {fmt.date(post.published_at ?? post.created_at)}
          <Items post={post} />
          <PostStatusChip post={post} />
        </p>
      </div>
    </article>
  );
}
