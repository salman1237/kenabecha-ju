import type { Metadata } from "next";

import { HiddenPost, PostView } from "@/components/posts/PostView";
import { serverGet } from "@/lib/api/server";
import { plainPostText } from "@/lib/postText";
import { absoluteUrl, shareImage } from "@/lib/site";
import type { Post, Shop } from "@/types/api";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = encodeURIComponent((await params).slug);
  const post = await serverGet<Post>(`/posts/${slug}`);
  if (!post) return { robots: { index: false, follow: false } };
  const title = `${post.title} — ${post.shop.shop_name}`;
  const description = plainPostText(post.description_html).slice(0, 200);
  const url = absoluteUrl(`/posts/${slug}`);
  const images = shareImage(post.images[0]?.image_url ?? post.listings[0]?.images[0]?.image_url, post.title);
  return {
    title: post.title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "article", title, description, url, images, publishedTime: post.published_at ?? post.created_at },
  };
}

export default async function PostPage({ params }: Props) {
  const slug = encodeURIComponent((await params).slug);
  const post = await serverGet<Post>(`/posts/${slug}`);
  const shop = post && (await serverGet<Shop>(`/shops/${encodeURIComponent(post.shop.slug)}`));
  return (
    <div className="wrap pt-4 pb-16 md:pt-6 md:pb-24">
      {post ? <PostView key={post.id} post={post} shop={shop} /> : <HiddenPost key={slug} slug={slug} />}
    </div>
  );
}
