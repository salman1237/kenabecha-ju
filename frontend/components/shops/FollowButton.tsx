"use client";

import { Check, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { toggleFollowShop } from "@/lib/api/shops";
import { withNext } from "@/lib/next";
import type { Shop } from "@/types/api";

/** Nobody follows their own shop, so its owner does not get the button. */
export function FollowButton({
  shop,
  following,
  onChange,
  next = `/shops/${shop.slug}`,
  variant = "outline",
  size = "sm",
  className,
}: {
  shop: Pick<Shop, "id" | "slug" | "shop_name" | "owner_id">;
  /** Null or undefined while nobody is logged in, or while it is not known yet. */
  following: boolean | null | undefined;
  onChange: (following: boolean) => void;
  /** Where to come back to after logging in. */
  next?: string;
} & Pick<React.ComponentProps<typeof Button>, "variant" | "size" | "className">) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  if (user?.id === shop.owner_id) return null;

  const press = async () => {
    if (!user) return router.push(withNext("/login", next));
    setBusy(true);
    try {
      onChange((await toggleFollowShop(shop.id)).following);
    } catch {
      toast.error(t.shops.followFailed);
    } finally {
      setBusy(false);
    }
  };

  const text = following ? t.shops.following : t.shops.follow;
  return (
    <Button
      variant={following ? "outline" : variant}
      size={size}
      className={className}
      aria-pressed={!!following}
      aria-label={`${text}: ${shop.shop_name}`}
      loading={busy}
      onClick={press}
    >
      {!busy && (following ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />)}
      {text}
    </Button>
  );
}
