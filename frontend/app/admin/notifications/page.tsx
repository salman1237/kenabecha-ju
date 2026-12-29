import type { Metadata } from "next";

import { BroadcastsAdmin } from "@/components/admin/BroadcastsAdmin";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.broadcasts.title };
}

export default function Page() {
  return <BroadcastsAdmin />;
}
