"use client";

import { Camera, Image as ImageIcon, ImagePlus } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/FormField";
import { SmartImage } from "@/components/ui/SmartImage";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useLanguage } from "@/context/LanguageContext";
import { mediaUrl } from "@/lib/utils";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

export type ShopImage = "logo" | "cover";

/** The two pictures of a shop as buyers see them, each with the button that changes it. */
export function ShopImages({
  name,
  logo,
  cover,
  busy,
  onPick,
}: {
  name: string;
  logo: string | null;
  cover: string | null;
  busy?: ShopImage | null;
  onPick: (kind: ShopImage, file: File) => void;
}) {
  const { t } = useLanguage();
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const kind = useRef<ShopImage>("logo");

  const button = (which: ShopImage, label: string, icon: React.ReactNode) => (
    <Button
      type="button"
      variant="outline"
      size="sm"
      loading={busy === which}
      disabled={!!busy}
      onClick={() => {
        kind.current = which;
        field.current?.click();
      }}
    >
      {busy !== which && icon}
      {label}
    </Button>
  );
  // A chosen file that is not on the server yet has an address of its own, which the image service cannot read.
  const picture = (url: string) =>
    url.startsWith("blob:") ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={mediaUrl(url)} alt="" className="absolute inset-0 size-full object-cover" />
    ) : null;

  return (
    <div className="grid gap-4">
      <div className="relative h-[120px] overflow-hidden rounded-[18px] bg-sunk md:h-[180px]">
        {(cover && picture(cover)) || (
          <SmartImage
            key={cover}
            src={cover}
            alt=""
            sizes="(max-width: 820px) 100vw, 1000px"
            fallback={<ImagePlus className="size-8 stroke-[1.6]" aria-hidden="true" />}
          />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-[18px] gap-y-3">
        <span className="relative">
          <UserAvatar
            key={logo}
            shop
            name={name || "?"}
            avatarUrl={logo?.startsWith("blob:") ? null : logo}
            sizes="92px"
            className="size-[92px] rounded-[24px] text-[2rem]"
          />
          {logo && <span className="absolute inset-0 overflow-hidden rounded-[24px] empty:hidden">{picture(logo)}</span>}
        </span>
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          {button("logo", logo ? t.shops.changeLogo : t.shops.addLogo, <Camera aria-hidden="true" />)}
          {button("cover", cover ? t.shops.changeCover : t.shops.addCover, <ImageIcon aria-hidden="true" />)}
          <span className="text-sm text-ink2">{t.shops.imageHint}</span>
        </div>
      </div>
      <FieldError>{error}</FieldError>
      <input
        ref={field}
        type="file"
        accept={TYPES.join()}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          const good = TYPES.includes(file.type) && file.size <= MAX_BYTES;
          setError(good ? null : t.listingForm.photoWrong.replace("{name}", file.name));
          if (good) onPick(kind.current, file);
        }}
      />
    </div>
  );
}
