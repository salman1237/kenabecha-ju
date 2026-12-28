import type { Metadata } from "next";

import { ShopInvites } from "@/components/shops/ShopInvites";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.shops.invitesTitle };
}

export default function InvitesPage() {
  return <ShopInvites />;
}
