import type { Metadata } from "next";

import { SecurityAdmin } from "@/components/admin/SecurityAdmin";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.admin.second.title };
}

export default function Page() {
  return <SecurityAdmin />;
}
