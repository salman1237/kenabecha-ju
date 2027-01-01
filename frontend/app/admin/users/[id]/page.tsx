import type { Metadata } from "next";

import { PersonAdmin } from "@/components/admin/PersonAdmin";
import { getTexts } from "@/lib/i18n/server";

/** Not the name: it would end up in the history of a shared browser. */
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.admin.users };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PersonAdmin key={id} id={id} />;
}
