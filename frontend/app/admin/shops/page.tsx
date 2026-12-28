import type { Metadata } from "next";

import { ShopsAdmin } from "@/components/admin/ShopsAdmin";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.admin.shops };
}

export default function Page() {
  return <ShopsAdmin />;
}
