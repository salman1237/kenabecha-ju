import type { Metadata } from "next";

import { NewListing } from "@/components/listings/NewListing";
import { getTexts } from "@/lib/i18n/server";
import type { SearchProps } from "@/lib/next";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.listingForm.createTitle, robots: { index: false, follow: false } };
}

export default async function NewListingPage({ searchParams }: SearchProps) {
  const { shop_id } = await searchParams;
  return <NewListing shopId={typeof shop_id === "string" ? shop_id : undefined} />;
}
