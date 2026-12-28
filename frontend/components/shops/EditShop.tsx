"use client";

import { StoreIcon, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { ShopDetailsForm } from "@/components/shops/ShopDetailsForm";
import { type ShopImage, ShopImages } from "@/components/shops/ShopImages";
import { ShopTeam } from "@/components/shops/ShopTeam";
import { ButtonLink } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageTitle } from "@/components/ui/page-title";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { deleteShop, getMyShops, updateShop, uploadShopCover, uploadShopLogo } from "@/lib/api/shops";
import { translateApiError } from "@/lib/i18n/errors";
import type { Shop } from "@/types/api";

/** Pictures, details, team and the end of one shop. */
export function EditShop({ id }: { id: string }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const router = useRouter();
  /** null when it is not one of theirs. */
  const [shop, setShop] = useState<Shop | null | undefined>();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<ShopImage | null>(null);

  const load = useCallback(() => {
    getMyShops().then(
      (shops) => {
        setShop(shops.find((s) => s.id === id) ?? null);
        setFailed(false);
      },
      () => setFailed(true),
    );
  }, [id]);
  useEffect(load, [load]);

  // The team part comes after the page has loaded, too late for the browser's own jump to it.
  useEffect(() => {
    if (shop && location.hash === "#team") document.getElementById("team")?.scrollIntoView();
  }, [shop?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const back = { href: "/shops/dashboard", label: t.shops.myShops };
  if (shop === null)
    return (
      <EmptyState
        icon={StoreIcon}
        title={t.shops.gone}
        description={t.shops.goneBody}
        action={<ButtonLink href={back.href}>{t.shops.toMine}</ButtonLink>}
      />
    );
  if (!shop)
    return failed ? (
      <ErrorState title={t.shops.failed} onRetry={load} />
    ) : (
      <div className="grid gap-5" aria-busy="true" aria-label={t.common.loading}>
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-80 rounded-3xl" />
        <Skeleton className="h-80 rounded-3xl" />
      </div>
    );

  const upload = async (kind: ShopImage, file: File) => {
    setBusy(kind);
    try {
      const { logo_url, cover_url } = await (kind === "logo" ? uploadShopLogo : uploadShopCover)(shop.id, file);
      setShop({ ...shop, logo_url, cover_url });
      toast.success(t.shops.photoSaved);
    } catch (err) {
      toast.error(translateApiError(err, t));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <PageTitle back={back}>{t.shops.editTitle.replace("{name}", shop.shop_name)}</PageTitle>
      <div className="grid gap-5">
        <Panel>
          <h2 className="t-h3 mb-4">{t.shops.logoAndCover}</h2>
          <ShopImages name={shop.shop_name} logo={shop.logo_url} cover={shop.cover_url} busy={busy} onPick={upload} />
        </Panel>
        <Panel>
          <h2 className="t-h3 mb-4">{t.shops.details}</h2>
          <ShopDetailsForm
            shop={shop}
            submit={t.common.saveChanges}
            onSave={async (payload) => {
              const { shop_name, slug, description, shop_type } = await updateShop(shop.id, payload);
              setShop({ ...shop, shop_name, slug, description, shop_type });
              toast.success(t.listingForm.saved);
            }}
          />
        </Panel>
        <ShopTeam shop={shop} />
        {shop.owner_id === user?.id && (
          <section className="mt-4 rounded-3xl border border-line px-[18px] py-5 md:p-7">
            <h2 className="t-h3">{t.shops.deleteTitle}</h2>
            <p className="mt-1 mb-4 text-ink2">{t.shops.deleteBody}</p>
            <ConfirmButton
              size="sm"
              title={t.shops.deleteAsk.replace("{name}", shop.shop_name)}
              body={t.shops.deleteBody}
              action={t.shops.deleteShop}
              onConfirm={async () => {
                await deleteShop(shop.id);
                toast.success(t.shops.deleted.replace("{name}", shop.shop_name));
                router.push("/shops/dashboard");
              }}
            >
              <Trash2 aria-hidden="true" />
              {t.shops.deleteShop}
            </ConfirmButton>
          </section>
        )}
      </div>
    </>
  );
}
