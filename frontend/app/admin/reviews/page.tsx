import type { Metadata } from "next";

import { ReviewsAdmin } from "@/components/admin/ReviewsAdmin";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.admin.reviews.title };
}

export default function Page() {
  return <ReviewsAdmin />;
}
