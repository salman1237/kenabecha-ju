import type { Metadata } from "next";

import { Saved } from "@/components/account/Saved";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.nav.saved };
}

export default function SavedPage() {
  return <Saved />;
}
