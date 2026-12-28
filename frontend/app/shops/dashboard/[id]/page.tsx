import type { Metadata } from "next";

import { EditShop } from "@/components/shops/EditShop";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.shops.edit };
}

export default async function EditShopPage({ params }: { params: Promise<{ id: string }> }) {
  return <EditShop id={(await params).id} />;
}
