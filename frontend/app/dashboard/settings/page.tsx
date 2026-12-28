import type { Metadata } from "next";

import { Settings } from "@/components/account/Settings";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.nav.settings };
}

export default function SettingsPage() {
  return <Settings />;
}
