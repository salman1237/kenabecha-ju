import type { Metadata } from "next";

import { FacebookPostsAdmin } from "@/components/admin/FacebookPostsAdmin";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.admin.facebook.title };
}

export default function Page() {
  return <FacebookPostsAdmin />;
}
