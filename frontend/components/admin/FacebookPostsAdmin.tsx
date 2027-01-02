"use client";

import { Check, Copy, Download, Share2, Undo2 } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageTitle } from "@/components/ui/page-title";
import { Panel } from "@/components/ui/panel";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Status } from "@/components/ui/status";
import { useLanguage } from "@/context/LanguageContext";
import { getFacebookPosts, tickFacebookPost } from "@/lib/api/admin";
import { readPicture } from "@/lib/api/client";
import { campusDay, FACEBOOK_POSTS, type FacebookPost, nextPost, pictureOf } from "@/lib/facebookPosts";
import { translateApiError } from "@/lib/i18n/errors";
import { formatShortDate } from "@/lib/i18n/format";

/**
 * The picture itself, loaded before anybody presses Share: a phone only opens its share sheet right after a press, not
 * after a download. Null while it loads, or when this browser cannot share files.
 */
function useSharable(post: FacebookPost) {
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
    const stop = new AbortController();
    readPicture(pictureOf(post), `kenabecha-${post.key}.png`, stop.signal)
      .then((next) => {
        if (navigator.canShare?.({ files: [next] })) setFile(next);
      })
      // The button to save it is still there.
      .catch(() => {});
    return () => stop.abort();
  }, [post]);
  return file;
}

/** One poster with everything that is done with it, in the order in which it is done. */
function PostKit({ post, postedAt, busy, onTick }: { post: FacebookPost; postedAt?: string; busy: boolean; onTick: () => void }) {
  const { t, locale } = useLanguage();
  const words = t.admin.facebook;
  const file = useSharable(post);

  const share = async () => {
    if (!file) return;
    try {
      // Only the picture. With words beside it some phones leave "Save Image" out.
      await navigator.share({ files: [file] });
    } catch (err) {
      if (!(err instanceof Error && err.name === "AbortError")) toast.error(t.errors.generic);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(post.caption);
      toast.success(words.copied);
    } catch {
      toast.error(words.copyFailed);
    }
  };
  return (
    <div className="grid items-start gap-6 md:grid-cols-[minmax(0,380px)_minmax(0,1fr)] md:gap-8">
      {/* The file itself, not a smaller copy: whoever holds a finger on it saves the best one. */}
      <Image
        src={pictureOf(post)}
        alt={words.picture.replace("{title}", post.title)}
        width={2160}
        height={2700}
        unoptimized
        className="h-auto w-full rounded-[18px] bg-sunk"
      />
      <div className="grid gap-3">
        {file && (
          <>
            <Button size="lg" onClick={share}>
              <Share2 aria-hidden="true" />
              {words.share}
            </Button>
            <p className="-mt-1 text-sm text-ink2">{words.shareHint}</p>
          </>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <a href={pictureOf(post)} download={`kenabecha-${post.key}.png`} className={buttonVariants({ variant: "outline" })}>
            <Download aria-hidden="true" />
            {words.save}
          </a>
          <Button variant="outline" onClick={copy}>
            <Copy aria-hidden="true" />
            {words.copy}
          </Button>
        </div>
        <Button variant={postedAt ? "secondary" : "ink"} loading={busy} onClick={onTick}>
          {!busy && (postedAt ? <Undo2 aria-hidden="true" /> : <Check aria-hidden="true" />)}
          {postedAt ? words.undo : words.done}
        </Button>
        {postedAt && (
          <Status tone="ok" icon={Check}>
            {words.postedOn.replace("{day}", formatShortDate(campusDay(new Date(postedAt)), locale))}
          </Status>
        )}
        <h3 className="t-h4 mt-3">{words.caption}</h3>
        <p lang="bn" className="rounded-[18px] bg-sunk px-[18px] py-4 wrap-anywhere whitespace-pre-line">
          {post.caption}
        </p>
      </div>
    </div>
  );
}

/** A poster for every day, for whoever runs the Facebook page from a phone. What was posted is the same for all admins. */
export function FacebookPostsAdmin() {
  const { t, fmt, locale } = useLanguage();
  const words = t.admin.facebook;
  const [posted, setPosted] = useState<Map<string, string> | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState<FacebookPost | null>(null);
  const [showPosted, setShowPosted] = useState(false);

  const load = useCallback(() => {
    let here = true;
    getFacebookPosts().then(
      ({ done }) => {
        if (!here) return;
        setPosted(new Map(done.map(({ key, at }) => [key, at])));
        setFailed(false);
      },
      () => here && setFailed(true),
    );
    return () => {
      here = false;
    };
  }, []);
  useEffect(load, [load]);

  const tick = async (post: FacebookPost) => {
    setBusy(post.key);
    try {
      const done = !posted?.has(post.key);
      const next = await tickFacebookPost(post.key, done);
      setPosted(new Map(next.done.map(({ key, at }) => [key, at])));
      toast.success(done ? words.saved : words.taken);
    } catch (err) {
      toast.error(translateApiError(err, t));
    } finally {
      setBusy(null);
    }
  };

  if (!posted)
    return (
      <>
        <PageTitle>{words.title}</PageTitle>
        {failed ? <ErrorState onRetry={load} /> : <Skeleton className="h-[640px] rounded-3xl" aria-busy="true" aria-label={t.common.loading} />}
      </>
    );

  const today = campusDay(new Date());
  // The newest of today. It stays there until tomorrow, so that nobody posts two by mistake.
  const ofToday = FACEBOOK_POSTS.filter(({ key }) => posted.has(key) && campusDay(new Date(posted.get(key)!)) === today).sort((a, b) =>
    posted.get(b.key)!.localeCompare(posted.get(a.key)!),
  )[0];
  const next = nextPost((key) => posted.has(key), today);
  const main = ofToday ?? next;

  const list = FACEBOOK_POSTS.filter(({ key }) => posted.has(key) === showPosted);
  const isDated = ({ day, when }: FacebookPost) => !!day || !!when;
  const groups = showPosted
    ? [{ title: words.posted, posts: list.sort((a, b) => posted.get(b.key)!.localeCompare(posted.get(a.key)!)) }]
    : [
        { title: words.daily, posts: list.filter((post) => !isDated(post)) },
        { title: words.dated, posts: list.filter(isDated) },
      ];
  const noteOf = ({ key, day, when, about }: FacebookPost) =>
    posted.has(key)
      ? words.postedOn.replace("{day}", formatShortDate(campusDay(new Date(posted.get(key)!)), locale))
      : day
        ? words.on.replace("{day}", formatShortDate(day, locale))
        : (when?.[locale] ?? about);
  const doneCount = FACEBOOK_POSTS.filter(({ key }) => posted.has(key)).length;

  return (
    <>
      <PageTitle lead={words.lead.replace("{done}", fmt.number(doneCount)).replace("{all}", fmt.number(FACEBOOK_POSTS.length))}>
        {words.title}
      </PageTitle>
      {main ? (
        <Panel aria-labelledby="facebook-today">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 id="facebook-today" className="t-h2">
              {words.today}
            </h2>
            {ofToday && (
              <Status tone="ok" icon={Check}>
                {words.postedToday}
              </Status>
            )}
          </div>
          <PostKit key={main.key} post={main} postedAt={posted.get(main.key)} busy={busy === main.key} onTick={() => tick(main)} />
          {ofToday && next && <p className="mt-5 text-ink2">{words.tomorrow.replace("{title}", next.title)}</p>}
        </Panel>
      ) : (
        <EmptyState title={words.allDone} description={words.allDoneHint} />
      )}

      <div className="mt-9 mb-5 flex gap-2.5">
        <Chip pressed={!showPosted} onClick={() => setShowPosted(false)}>
          {words.toDo} {fmt.number(FACEBOOK_POSTS.length - doneCount)}
        </Chip>
        <Chip pressed={showPosted} onClick={() => setShowPosted(true)}>
          {words.posted} {fmt.number(doneCount)}
        </Chip>
      </div>
      {showPosted && !list.length && <p className="text-ink2">{words.nothingPosted}</p>}
      {groups
        .filter(({ posts }) => posts.length)
        .map(({ title, posts }) => (
          <section key={title} className="mb-8">
            <h2 className="t-h3 mb-3">{title}</h2>
            <ul className="grid gap-2 xl:grid-cols-2">
              {posts.map((post) => (
                <li key={post.key} className="flex items-center gap-2.5 rounded-[18px] bg-surface p-2.5 pr-3">
                  <button
                    type="button"
                    aria-label={words.open.replace("{title}", post.title)}
                    onClick={() => setOpen(post)}
                    className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
                  >
                    <Image src={pictureOf(post)} alt="" width={64} height={80} sizes="64px" className="h-20 w-16 shrink-0 rounded-lg bg-sunk" />
                    <span className="min-w-0">
                      <b lang="bn" className="block leading-snug font-semibold wrap-break-word">
                        {post.title}
                      </b>
                      <span className="block text-sm text-ink2">{noteOf(post)}</span>
                    </span>
                  </button>
                  <Button
                    variant={posted.has(post.key) ? "secondary" : "outline"}
                    size="sm"
                    loading={busy === post.key}
                    aria-label={(posted.has(post.key) ? words.markUndone : words.markDone).replace("{title}", post.title)}
                    onClick={() => tick(post)}
                  >
                    {busy !== post.key && (posted.has(post.key) ? <Undo2 aria-hidden="true" /> : <Check aria-hidden="true" />)}
                    {!posted.has(post.key) && words.doneShort}
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        ))}

      <Sheet open={!!open} onOpenChange={(now) => !now && setOpen(null)}>
        <SheetContent side="bottom">
          {open && (
            <div className="mx-auto w-full max-w-[1000px] p-5 pb-9 md:p-8">
              <SheetTitle lang="bn" className="mb-5 pr-14">
                {open.title}
              </SheetTitle>
              <PostKit key={open.key} post={open} postedAt={posted.get(open.key)} busy={busy === open.key} onTick={() => tick(open)} />
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
