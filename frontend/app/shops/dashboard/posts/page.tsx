import type { Metadata } from "next";

import { MyPosts } from "@/components/posts/MyPosts";
import { getTexts } from "@/lib/i18n/server";
import type { SearchProps } from "@/lib/next";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.nav.shopPosts };
}

export default async function MyPostsPage({ searchParams }: SearchProps) {
  const { shop_id } = await searchParams;
  return <MyPosts shopId={typeof shop_id === "string" ? shop_id : undefined} />;
}
