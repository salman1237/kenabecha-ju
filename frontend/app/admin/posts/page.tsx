import type { Metadata } from "next";

import { PostsAdmin } from "@/components/admin/PostsAdmin";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.admin.postsTitle };
}

export default function Page() {
  return <PostsAdmin />;
}
