import type { Metadata } from "next";

import { UsersAdmin } from "@/components/admin/UsersAdmin";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.admin.users };
}

export default function Page() {
  return <UsersAdmin />;
}
