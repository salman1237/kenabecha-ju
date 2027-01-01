"use client";

import { Check, CircleCheck, EllipsisVertical, EyeOff, FileText, Trash2, X } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";

import { useWaiting } from "@/components/admin/AdminShell";
import { BulkButtons, useBulkResult } from "@/components/admin/BulkBar";
import { type Column, DataTable } from "@/components/admin/DataTable";
import { PostStatusChip } from "@/components/posts/PostCard";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FormField } from "@/components/ui/FormField";
import { PageTitle } from "@/components/ui/page-title";
import { Panel } from "@/components/ui/panel";
import { SmartImage } from "@/components/ui/SmartImage";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useLanguage } from "@/context/LanguageContext";
import { useAdminList } from "@/hooks/useAdminList";
import { approvePost, type Ask, listAdminPosts, rejectPost, removeAdminPost, unpublishPost } from "@/lib/api/admin";
import { bulkApprovePosts, bulkDeletePosts, bulkRejectPosts, bulkUnpublishPosts } from "@/lib/api/dashboard-admin";
import { translateApiError } from "@/lib/i18n/errors";
import { plainPostText, postText } from "@/lib/postText";
import type { Post } from "@/types/api";

const REASON = 1000;
const photoOf = (post: Post) => post.images[0]?.image_url ?? post.listings[0]?.images[0]?.image_url;

function Reason({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  const { t } = useLanguage();
  return (
    <FormField label={t.admin.whatToChange} htmlFor={id} hint={t.admin.whatToChangeHint}>
      <Textarea id={id} rows={2} maxLength={REASON} autoFocus value={value} onChange={(e) => onChange(e.target.value)} />
    </FormField>
  );
}

/** A post that waits, with all that is needed to decide about it. */
function WaitingPost({ post, onRead, onDecided }: { post: Post; onRead: () => void; onDecided: () => void }) {
  const { t, fmt } = useLanguage();
  const [reason, setReason] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<Post>, said: string) => {
    setBusy(true);
    try {
      await work();
      toast.success(said.replace("{shop}", post.shop.shop_name));
      onDecided();
    } catch (err) {
      toast.error(translateApiError(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel as="article" className="grid gap-x-6 gap-y-3.5 p-[18px] md:grid-cols-[260px_minmax(0,1fr)] md:p-[18px]">
      <span className="block aspect-[1.4] overflow-hidden rounded-2xl max-md:max-w-[260px]">
        <SmartImage src={photoOf(post)} alt="" sizes="260px" />
      </span>
      <div className="min-w-0">
        <p className="flex items-center gap-2.5 text-sm">
          <UserAvatar shop name={post.shop.shop_name} avatarUrl={post.shop.logo_url} className="size-8 rounded-[10px] text-sm" />
          <span>
            {post.shop.shop_name}{" "}
            <span className="text-ink2">
              · {fmt.relativeTime(post.created_at)} · {fmt.count(post.listings.length, t.counts.items)}
            </span>
          </span>
        </p>
        <h3 className="t-h3 mt-2.5 wrap-break-word">{post.title}</h3>
        <p className="mt-1 line-clamp-3 max-w-[60ch] wrap-break-word text-ink2">{plainPostText(post.description_html)}</p>
        {reason === null ? (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" loading={busy} onClick={() => run(() => approvePost(post.id), t.admin.approvedSaid)}>
              {!busy && <Check aria-hidden="true" />}
              {t.admin.approve}
            </Button>
            <Button variant="outline" size="sm" disabled={busy} onClick={() => setReason("")}>
              {t.admin.reject}
            </Button>
            <Button variant="ghost" size="sm" onClick={onRead}>
              {t.admin.readAll}
            </Button>
          </div>
        ) : (
          <div className="mt-4 grid max-w-[560px] animate-popin gap-2.5">
            <Reason id={`why-${post.id}`} value={reason} onChange={setReason} />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="destructive"
                size="sm"
                loading={busy}
                disabled={!reason.trim()}
                onClick={() => run(() => rejectPost(post.id, reason.trim()), t.admin.rejectedSaid)}
              >
                {t.admin.rejectPost}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setReason(null)}>
                {t.common.cancel}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}

export function PostsAdmin() {
  const { t, fmt } = useLanguage();
  const { refresh } = useWaiting();
  const say = useBulkResult();
  const waiting = useAdminList<Post>(useCallback((ask: Ask) => listAdminPosts(ask, "pending"), []));
  const list = useAdminList<Post>(listAdminPosts);
  const [reading, setReading] = useState<Post | null>(null);
  const [readOpen, setReadOpen] = useState(false);
  const [rejecting, setRejecting] = useState<{ posts: Post[]; clear?: () => void }>({ posts: [] });
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [deleting, setDeleting] = useState<Post | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const reload = () => {
    waiting.load();
    list.load();
    refresh();
  };
  const read = (post: Post) => {
    setReading(post);
    setReadOpen(true);
  };
  const reject = (posts: Post[], clear?: () => void) => {
    setReason("");
    setRejecting({ posts, clear });
    setRejectOpen(true);
  };
  const run = (work: Promise<Post>) => work.then(reload, (err) => toast.error(translateApiError(err, t)));

  const columns = useMemo<Column<Post>[]>(
    () => [
      {
        key: "title",
        sorts: true,
        header: t.admin.title,
        value: (p) => p.title,
        className: "lg:w-[34%]",
        cell: (p) => <span className="font-semibold wrap-break-word">{p.title}</span>,
      },
      { key: "shop", sorts: true, header: t.admin.shop, value: (p) => p.shop.shop_name, cell: (p) => p.shop.shop_name },
      {
        key: "status",
        sorts: true,
        header: t.dashboard.status,
        value: (p) => t.postStatuses[p.status],
        cell: (p) => <PostStatusChip post={p} always />,
      },
      {
        key: "items",
        sorts: true,
        header: t.admin.linked,
        value: (p) => p.listings.length,
        right: true,
        cell: (p) => fmt.number(p.listings.length),
      },
      {
        key: "sent",
        sorts: true,
        header: t.admin.sent,
        value: (p) => p.created_at,
        cell: (p) => <span className="whitespace-nowrap">{fmt.date(p.created_at)}</span>,
      },
    ],
    [t, fmt],
  );

  return (
    <>
      <PageTitle>{t.admin.postsTitle}</PageTitle>
      {waiting.rows && (
        <section aria-labelledby="waiting-posts" className="mb-10">
          <h2 id="waiting-posts" className="t-h3 mb-3.5">
            {waiting.total ? fmt.count(waiting.total, t.admin.waitForYou) : t.admin.noneWait}
          </h2>
          {waiting.rows.length ? (
            <div className="grid gap-3">
              {waiting.rows.map((post) => (
                <WaitingPost key={post.id} post={post} onRead={() => read(post)} onDecided={reload} />
              ))}
            </div>
          ) : (
            <Panel as="div" className="flex items-center gap-4">
              <CircleCheck className="size-[30px] shrink-0 text-leaf" aria-hidden="true" />
              <p>{t.admin.postsClear}</p>
            </Panel>
          )}
        </section>
      )}

      <DataTable
        {...list}
        as="part"
        title={t.admin.allPosts}
        onRetry={list.load}
        onMore={list.more}
        columns={columns}
        nameOf={(p) => p.title}
        searchLabel={t.admin.searchPosts}
        exportName="posts"
        selection={(chosen, clear) => (
          <BulkButtons
            ids={chosen.map((p) => p.id)}
            clear={clear}
            onDone={reload}
            actions={[
              { label: t.admin.approve, icon: Check, run: bulkApprovePosts },
              { label: t.admin.reject, icon: X, onClick: () => reject(chosen, clear) },
              { label: t.admin.unpublish, icon: EyeOff, run: bulkUnpublishPosts },
              {
                label: t.common.delete,
                icon: Trash2,
                run: bulkDeletePosts,
                confirm: { title: fmt.count(chosen.length, t.admin.deletePosts), body: t.admin.deletePostBody },
              },
            ]}
          />
        )}
        actions={(p) => (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="ghost" size="icon-sm" aria-label={t.dashboard.more.replace("{title}", p.title)} />}
            >
              <EllipsisVertical aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => read(p)}>
                <FileText aria-hidden="true" />
                {t.admin.readAll}
              </DropdownMenuItem>
              {p.status !== "published" && (
                <DropdownMenuItem onClick={() => run(approvePost(p.id))}>
                  <Check aria-hidden="true" />
                  {t.admin.approve}
                </DropdownMenuItem>
              )}
              {p.status !== "rejected" && (
                <DropdownMenuItem onClick={() => reject([p])}>
                  <X aria-hidden="true" />
                  {t.admin.reject}
                </DropdownMenuItem>
              )}
              {p.status === "published" && (
                <DropdownMenuItem onClick={() => run(unpublishPost(p.id))}>
                  <EyeOff aria-hidden="true" />
                  {t.admin.unpublish}
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => {
                  setDeleting(p);
                  setDeleteOpen(true);
                }}
              >
                <Trash2 aria-hidden="true" />
                {t.common.delete}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      />

      <Dialog open={readOpen} onOpenChange={setReadOpen}>
        <DialogContent className="md:max-w-[640px]">
          <DialogHeader>
            <DialogTitle className="wrap-break-word">{reading?.title}</DialogTitle>
            <DialogDescription>{reading?.shop.shop_name}</DialogDescription>
          </DialogHeader>
          {reading && (
            <>
              {reading.images.map((image) => (
                <span key={image.id} className="block aspect-[1.4] overflow-hidden rounded-2xl">
                  <SmartImage src={image.image_url} alt="" sizes="640px" />
                </span>
              ))}
              <div className="grid gap-3 text-lg leading-relaxed wrap-break-word">{postText(reading.description_html)}</div>
              {reading.listings.length > 0 && (
                <ul className="border-t border-line pt-3">
                  {reading.listings.map((l) => (
                    <li key={l.id} className="py-1">
                      <a href={`/listings/${l.id}`} target="_blank" className="inline-flex min-h-11 items-center underline underline-offset-4">
                        {l.title}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        title={
          rejecting.posts.length === 1
            ? t.admin.rejectQuestion.replace("{title}", rejecting.posts[0].title)
            : fmt.count(rejecting.posts.length, t.admin.rejectPosts)
        }
        body={t.admin.rejectBody}
        fields={<Reason id="reject-reason" value={reason} onChange={setReason} />}
        action={t.admin.reject}
        disabled={!reason.trim()}
        onConfirm={async () => {
          say(await bulkRejectPosts(rejecting.posts.map((p) => p.id), reason.trim()));
          rejecting.clear?.();
          reload();
        }}
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t.admin.deleteQuestion.replace("{title}", deleting?.title ?? "")}
        body={t.admin.deletePostBody}
        action={t.common.delete}
        onConfirm={async () => {
          if (deleting) await removeAdminPost(deleting.id);
          reload();
        }}
      />
    </>
  );
}
