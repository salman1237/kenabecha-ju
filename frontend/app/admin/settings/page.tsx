import type { Metadata } from "next";

import { SettingsAdmin } from "@/components/admin/SettingsAdmin";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.admin.settings.title };
}

export default function Page() {
  return <SettingsAdmin />;
}
