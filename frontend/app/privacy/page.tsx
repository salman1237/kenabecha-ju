import type { Metadata } from "next";

import { LegalPage } from "@/components/layout/LegalPage";
import { getTexts } from "@/lib/i18n/server";
import { SITE_NAME } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return {
    title: t.legal.privacy,
    description: `What data ${SITE_NAME} collects, why, and what control you have over it.`,
    alternates: { canonical: "/privacy" },
  };
}

export default function PrivacyPage() {
  return <LegalPage which="privacy" />;
}
