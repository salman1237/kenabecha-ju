import type { Metadata } from "next";

import { ReportsAdmin } from "@/components/admin/ReportsAdmin";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.admin.reports };
}

export default function Page() {
  return <ReportsAdmin />;
}
