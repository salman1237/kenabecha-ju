"use client";

import { Megaphone, PenLine, SquarePen, Store, Trash2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { PostStatusChip } from "@/components/posts/PostCard";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { NativeSelect } from "@/components/ui/native-select";
import { PageTitle } from "@/components/ui/page-title";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartImage } from "@/components/ui/SmartImage";
import { useLanguage } from "@/context/LanguageContext";
import { deletePost, getMyPosts } from "@/lib/api/posts";
import { getMyShops } from "@/lib/api/shops";
import type { Post, Shop } from "@/types/api";

/** The editor is the largest part of the page, and most visits only look at the list. */
const PostComposer = dynamic(() => import("@/components/posts/PostComposer").then((m) => m.PostComposer), {
  ssr: false,
  loading: () => <Skeleton className="h-96 rounded-xl" />,
});

function Row({ post, onEdit, onDeleted }: { post: Post; onEdit: () => void; onDeleted: () => void }) {
  const { t, fmt } = useLanguage();
  const when = post.published_at
    ? t.posts.publishedOn.replace("{date}", fmt.date(post.published_at))
    : t.posts.sent.replace("{date}", fmt.date(post.created_at));
  return (
    <li className="grid grid-cols-[88px_minmax(0,1fr)] items-center gap-x-3.5 gap-y-3 rounded-[20px] bg-surface p-3.5 md:grid-cols-[112px_minmax(0,1fr)_auto] md:gap-x-5">
      <span className="block aspect-[1/.82] self-start overflow-hidden rounded-md">
        <SmartImage
          src={post.images[0]?.image_url ?? post.listings[0]?.images[0]?.image_url}
          alt=""
          sizes="112px"
          fallback={
            <span className="grid size-full place-items-center bg-pad text-on-pad2">
              <Megaphone className="size-8 stroke-[1.5]" aria-hidden="true" />
            </span>
          }
        />
      </span>
      <div className="min-w-0">
        <h3 className="t-h4 wrap-break-word">{post.title}</h3>
        <p className="mt-0.5 mb-2 text-sm text-ink2">
          {when}
          {post.listings.length > 0 && `, ${fmt.count(post.listings.length, t.counts.items)}`}
        </p>
        <PostStatusChip post={post} always />
        {post.status === "rejected" && post.rejection_reason && (
          <p className="mt-2 wrap-break-word">
            <b className="font-semibold">{t.posts.why}</b> {post.rejection_reason}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1 max-md:col-span-2 md:justify-end">
        {post.status === "published" && (
          <ButtonLink variant="ghost" size="sm" href={`/posts/${post.slug}`}>
            {t.posts.view}
          </ButtonLink>
        )}
        {post.status === "rejected" ? (
          <Button variant="outline" size="sm" onClick={onEdit}>
            {t.posts.resend}
          </Button>
        ) : (
          <Button variant="ghost" size="icon" aria-label={`${t.common.edit}: ${post.title}`} onClick={onEdit}>
            <SquarePen aria-hidden="true" />
          </Button>
        )}
        <ConfirmButton
          variant="ghost"
          size="icon"
          aria-label={`${t.common.delete}: ${post.title}`}
          title={t.posts.deleteAsk.replace("{title}", post.title)}
          body={t.posts.deleteBody}
          action={t.common.delete}
          onConfirm={async () => {
            await deletePost(post.id);
            toast.success(t.posts.deleted);
            onDeleted();
          }}
        >
          <Trash2 aria-hidden="true" />
        </ConfirmButton>
      </div>
    </li>
  );
}

/** The posts of one shop, whatever an admin has said about them, and the place to write one. */
export function MyPosts({ shopId }: { shopId?: string }) {
  const { t } = useLanguage();
  const router = useRouter();
  const [shops, setShops] = useState<Shop[] | null>(null);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [writing, setWriting] = useState<"new" | Post | null>(null);
  const top = useRef<HTMLDivElement>(null);

  const active = shops?.find((s) => s.id === shopId) ?? shops?.[0];
  const activeId = active?.id;

  const loadShops = useCallback(() => {
    getMyShops().then(
      (found) => {
        setShops(found);
        setFailed(false);
      },
      () => setFailed(true),
    );
  }, []);
  useEffect(loadShops, [loadShops]);

  const load = useCallback(() => {
    if (!activeId) return;
    getMyPosts(activeId).then(
      (found) => {
        setPosts(found);
        setFailed(false);
      },
      () => setFailed(true),
    );
  }, [activeId]);
  useEffect(load, [load]);

  const write = (what: "new" | Post) => {
    setWriting(what);
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: "start" }));
  };
  const button = (
    <Button onClick={() => write("new")}>
      <PenLine aria-hidden="true" />
      {t.posts.write}
    </Button>
  );

  return (
    <>
      <PageTitle
        action={
          active && (
            <div className="flex flex-wrap items-center gap-2.5 max-md:w-full">
              {shops!.length > 1 && (
                <NativeSelect
                  aria-label={t.posts.shop}
                  value={active.id}
                  wrapperClassName="min-w-52 max-md:flex-1"
                  onChange={(e) => {
                    setWriting(null);
                    setPosts(null);
                    router.replace(`/shops/dashboard/posts?shop_id=${e.target.value}`);
                  }}
                >
                  {shops!.map((shop) => (
                    <option key={shop.id} value={shop.id}>
                      {shop.shop_name}
                    </option>
                  ))}
                </NativeSelect>
              )}
              {!writing && !!posts?.length && button}
            </div>
          )
        }
      >
        {t.nav.shopPosts}
      </PageTitle>

      <div ref={top} className="scroll-mt-28">
        {writing && active && (
          <Panel className="mb-10 animate-rise">
            <h2 className="t-h3 mb-5">{writing === "new" ? t.posts.write : t.posts.edit}</h2>
            <PostComposer
              key={writing === "new" ? "new" : writing.id}
              shopId={active.id}
              post={writing === "new" ? undefined : writing}
              onCancel={() => setWriting(null)}
              onDone={() => {
                setWriting(null);
                load();
              }}
            />
          </Panel>
        )}
      </div>

      {shops && !active ? (
        <EmptyState
          icon={Store}
          title={t.posts.needShop}
          description={t.posts.needShopBody}
          action={<ButtonLink href="/shops/dashboard/new">{t.shops.openTitle}</ButtonLink>}
        />
      ) : posts ? (
        posts.length ? (
          <>
            {writing && <h2 className="t-h2 mb-4">{t.posts.yours}</h2>}
            <ul className="grid gap-3">
              {posts.map((post) => (
                <Row key={post.id} post={post} onEdit={() => write(post)} onDeleted={load} />
              ))}
            </ul>
          </>
        ) : (
          !writing && (
            <EmptyState
              icon={Megaphone}
              title={t.posts.noneYours}
              description={t.posts.noneYoursBody}
              action={button}
            />
          )
        )
      ) : failed ? (
        <ErrorState title={t.posts.failed} onRetry={active ? load : loadShops} />
      ) : (
        <div className="grid gap-3" aria-busy="true" aria-label={t.common.loading}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[120px] rounded-[20px]" />
          ))}
        </div>
      )}
    </>
  );
}
