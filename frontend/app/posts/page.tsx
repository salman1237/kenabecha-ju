import type { Metadata } from "next";

import { PostFeed } from "@/components/posts/PostFeed";
import { PageFailed } from "@/components/ui/PageFailed";
import { serverGet } from "@/lib/api/server";
import { FEED_SIZE } from "@/lib/browse";
import { getTexts } from "@/lib/i18n/server";
import type { Page, Post } from "@/types/api";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.posts.title, description: t.posts.lead, alternates: { canonical: "/posts" } };
}

export default async function PostsPage() {
  const [{ t }, feed] = await Promise.all([getTexts(), serverGet<Page<Post>>(`/posts/feed?limit=${FEED_SIZE}`)]);
  return (
    <div className="wrap pt-6 pb-16 md:pt-11 md:pb-24">
      <h1 className="t-h1">{t.posts.title}</h1>
      <p className="t-lead mt-2 mb-7">{t.posts.lead}</p>
      {feed ? <PostFeed first={feed} /> : <PageFailed title={t.posts.failed} />}
    </div>
  );
}
