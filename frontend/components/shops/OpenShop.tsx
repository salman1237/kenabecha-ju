"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { ProfileNeeded } from "@/components/auth/LoginNeeded";
import { ShopDetailsForm } from "@/components/shops/ShopDetailsForm";
import { type ShopImage, ShopImages } from "@/components/shops/ShopImages";
import { PageTitle } from "@/components/ui/page-title";
import { Panel } from "@/components/ui/panel";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { createShop, uploadShopCover, uploadShopLogo } from "@/lib/api/shops";

/** A new shop. Its pictures wait here until the shop exists. */
export function OpenShop() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [images, setImages] = useState<Partial<Record<ShopImage, { file: File; url: string }>>>({});
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL(url)), []);

  if (user && !user.profile_complete) return <ProfileNeeded next="/shops/dashboard/new" />;

  return (
    <>
      <PageTitle back={{ href: "/shops/dashboard", label: t.shops.myShops }} lead={t.shops.openLead}>
        {t.shops.openTitle}
      </PageTitle>
      <Panel className="grid gap-7">
        <ShopImages
          name={name}
          logo={images.logo?.url ?? null}
          cover={images.cover?.url ?? null}
          onPick={(kind, file) => {
            const url = URL.createObjectURL(file);
            urls.current.push(url);
            setImages((before) => ({ ...before, [kind]: { file, url } }));
          }}
        />
        <ShopDetailsForm
          submit={t.shops.openTitle}
          onName={setName}
          onSave={async (payload) => {
            const shop = await createShop(payload);
            const sent = await Promise.allSettled([
              images.logo && uploadShopLogo(shop.id, images.logo.file),
              images.cover && uploadShopCover(shop.id, images.cover.file),
            ]);
            // The shop exists now. A photo that did not arrive can be sent again from its own page.
            const lost = sent.some((s) => s.status === "rejected");
            if (lost) toast.error(t.shops.openedNoPhoto);
            else toast.success(t.shops.opened.replace("{name}", shop.shop_name));
            router.push(lost ? `/shops/dashboard/${shop.id}` : "/shops/dashboard");
          }}
        />
      </Panel>
    </>
  );
}
