import type { Metadata } from "next";

import { ListingsAdmin } from "@/components/admin/ListingsAdmin";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.admin.listings };
}

export default function Page() {
  return <ListingsAdmin />;
}
