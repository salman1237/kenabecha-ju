import type { Metadata } from "next";

import { LegalPage } from "@/components/layout/LegalPage";
import { getTexts } from "@/lib/i18n/server";
import { SITE_NAME } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return {
    title: t.legal.terms,
    description: `The rules for buying, selling and running a shop on ${SITE_NAME}.`,
    alternates: { canonical: "/terms" },
  };
}

export default function TermsPage() {
  return <LegalPage which="terms" />;
}
