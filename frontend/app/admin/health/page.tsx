import type { Metadata } from "next";

import { HealthAdmin } from "@/components/admin/HealthAdmin";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.admin.health.title };
}

export default function Page() {
  return <HealthAdmin />;
}
