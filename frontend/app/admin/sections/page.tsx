import type { Metadata } from "next";

import { LandingAdmin } from "@/components/admin/LandingAdmin";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.admin.landing };
}

export default function Page() {
  return <LandingAdmin />;
}
