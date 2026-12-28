import type { Metadata } from "next";

import { NavigationAdmin } from "@/components/admin/NavigationAdmin";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.admin.navigation };
}

export default function Page() {
  return <NavigationAdmin />;
}
