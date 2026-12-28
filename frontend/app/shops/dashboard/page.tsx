import type { Metadata } from "next";

import { MyShops } from "@/components/shops/MyShops";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.shops.myShops };
}

export default function MyShopsPage() {
  return <MyShops />;
}
