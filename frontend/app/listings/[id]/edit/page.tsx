import type { Metadata } from "next";

import { EditListing } from "@/components/listings/EditListing";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.listingForm.editTitle, robots: { index: false, follow: false } };
}

export default async function EditListingPage({ params }: { params: Promise<{ id: string }> }) {
  return <EditListing id={(await params).id} />;
}
