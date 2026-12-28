"use client";

import { Megaphone } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { LeadPost, PostCard } from "@/components/posts/PostCard";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/EmptyState";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { getFeed } from "@/lib/api/posts";
import { FEED_SIZE } from "@/lib/browse";
import type { Page, Post } from "@/types/api";

export function PostFeed({ first }: { first: Page<Post> }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [feed, setFeed] = useState(first);
  const [busy, setBusy] = useState(false);

  // For somebody who follows shops the order is their own.
  const userId = user?.id;
  useEffect(() => {
    if (userId) getFeed(FEED_SIZE).then(setFeed).catch(() => {});
  }, [userId]);

  const load = async () => {
    setBusy(true);
    try {
      const page = await getFeed(FEED_SIZE - 1, feed.items.length);
      // Something new may have come out in the meantime and moved the rest down.
      const known = new Set(feed.items.map((p) => p.id));
      setFeed({ ...page, items: [...feed.items, ...page.items.filter((p) => !known.has(p.id))] });
    } catch {
      toast.error(t.posts.failed);
    } finally {
      setBusy(false);
    }
  };

  const [lead, ...rest] = feed.items;
  if (!lead) return <EmptyState icon={Megaphone} title={t.posts.none} description={t.posts.noneBody} />;
  return (
    <>
      <LeadPost post={lead} />
      {rest.length > 0 && (
        <div className="mt-10 grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-x-7 gap-y-10 md:mt-13 md:gap-y-12">
          {rest.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}
      {feed.items.length < feed.total && (
        <div className="mt-14 grid place-items-center">
          <Button variant="outline" onClick={load} loading={busy}>
            {t.browse.loadMore}
          </Button>
        </div>
      )}
    </>
  );
}
