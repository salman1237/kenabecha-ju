import type { Metadata } from "next";

import { Overview } from "@/components/account/Overview";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.nav.overview };
}

export default function OverviewPage() {
  return <Overview />;
}
