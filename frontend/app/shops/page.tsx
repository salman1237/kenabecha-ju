import type { Metadata } from "next";

import { ShopList } from "@/components/shops/ShopList";
import { PageFailed } from "@/components/ui/PageFailed";
import { serverGet } from "@/lib/api/server";
import { getTexts } from "@/lib/i18n/server";
import type { Shop } from "@/types/api";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.shops.title, description: t.shops.lead, alternates: { canonical: "/shops" } };
}

export default async function ShopsPage() {
  const [{ t }, shops] = await Promise.all([getTexts(), serverGet<Shop[]>("/shops?limit=100")]);
  return (
    <div className="wrap pt-6 pb-16 md:pt-11 md:pb-24">
      {shops ? (
        <ShopList first={shops} />
      ) : (
        <>
          <h1 className="t-h1 mb-6">{t.shops.title}</h1>
          <PageFailed title={t.shops.failed} />
        </>
      )}
    </div>
  );
}
