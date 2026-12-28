import type { Metadata } from "next";

import { CategoriesAdmin } from "@/components/admin/CategoriesAdmin";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.admin.categories };
}

export default function Page() {
  return <CategoriesAdmin />;
}
