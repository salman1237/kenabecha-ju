import type { Metadata } from "next";

import { AuditAdmin } from "@/components/admin/AuditAdmin";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.admin.audit };
}

export default function Page() {
  return <AuditAdmin />;
}
