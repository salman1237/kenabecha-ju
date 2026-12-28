import type { Metadata } from "next";

import { OpenShop } from "@/components/shops/OpenShop";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.shops.openTitle };
}

export default function OpenShopPage() {
  return <OpenShop />;
}
