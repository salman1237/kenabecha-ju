import type { Metadata } from "next";

import { MyListings } from "@/components/account/MyListings";
import { getTexts } from "@/lib/i18n/server";
import type { SearchProps } from "@/lib/next";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.nav.myListings };
}

export default async function MyListingsPage({ searchParams }: SearchProps) {
  const { shop, status } = await searchParams;
  return (
    <MyListings
      initialShop={typeof shop === "string" ? shop : undefined}
      initialStatus={typeof status === "string" ? status : undefined}
    />
  );
}
