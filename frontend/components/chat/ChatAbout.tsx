"use client";

import { Handshake, MessageCircle, Phone, SquarePen } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { BlockButton } from "@/components/BlockButton";
import { ReportButton } from "@/components/ReportButton";
import { ListingStatus } from "@/components/listings/ListingStatus";
import { Button, ButtonLink, buttonVariants } from "@/components/ui/button";
import { SmartImage } from "@/components/ui/SmartImage";
import { Rate } from "@/components/ui/stars";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useLanguage } from "@/context/LanguageContext";
import { markSold } from "@/lib/api/listings";
import { getShopStats } from "@/lib/api/shops";
import { getUserProfile } from "@/lib/api/users";
import { otherSide } from "@/lib/chat";
import { translateApiError } from "@/lib/i18n/errors";
import { toTelHref, toWhatsAppHref } from "@/lib/utils";
import type { Conversation, ListingStatus as State } from "@/types/api";

/** The other side of the chat. Not a link once there is nothing behind it. */
export function MaybeLink({ href, ...props }: { href: string | null; className: string; children: React.ReactNode }) {
  return href ? <Link href={href} {...props} /> : <div {...props} />;
}

/** What the chat is about and with whom: beside the messages, or behind "more" where there is no room. */
export function ChatAbout({
  conversation,
  onStatus,
  onBlock,
}: {
  conversation: Conversation;
  onStatus: (status: State) => void;
  /** Blocked or not any more: whether both can write has to be asked again. */
  onBlock: () => void;
}) {
  const { t, fmt } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [rating, setRating] = useState<{ average: number | null; count: number } | null>(null);
  const { listing, shop, is_seller, counterparty } = conversation;
  const other = otherSide(conversation, t);
  const { gone } = other;
  const slug = other.shop ? shop?.slug : undefined;
  const { phone, whatsapp_number: whatsapp } = counterparty;

  useEffect(() => {
    if (gone) return;
    let current = true;
    (slug
      ? getShopStats(slug).then((s) => ({ average: s.average_rating, count: s.review_count }))
      : getUserProfile(counterparty.id).then((p) => ({ average: p.average_rating, count: p.rating_count }))
    )
      .then((found) => current && setRating(found))
      // The rating is an extra. Without it the line is just shorter.
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [slug, counterparty.id, gone]);

  const sold = async () => {
    setBusy(true);
    try {
      onStatus((await markSold(listing.id)).status);
    } catch (err) {
      toast.error(translateApiError(err, t));
    } finally {
      setBusy(false);
    }
  };

  const small = buttonVariants({ variant: "outline", size: "sm" });
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-[18px]">
      <Link href={`/listings/${listing.id}`} className="group/about grid gap-3.5 rounded-2xl">
        <span className="block aspect-[5/4] overflow-hidden rounded-[18px]">
          <SmartImage
            src={listing.image_url}
            alt=""
            sizes="320px"
            className="transition-transform duration-600 ease-glide group-hover/about:scale-[1.045]"
          />
        </span>
        <span className="t-h4 group-hover/about:underline">{listing.title}</span>
      </Link>
      {listing.status !== "active" && <ListingStatus status={listing.status} />}
      {is_seller && (
        <div className="grid gap-2">
          {listing.status === "active" && !shop && (
            <Button variant="outline" size="sm" loading={busy} onClick={sold}>
              {!busy && <Handshake aria-hidden="true" />}
              {t.listing.markSold}
            </Button>
          )}
          <ButtonLink variant="ghost" size="sm" href={`/listings/${listing.id}/edit`}>
            <SquarePen aria-hidden="true" />
            {t.listing.editListing}
          </ButtonLink>
        </div>
      )}
      <hr className="border-line" />
      <MaybeLink href={gone ? null : other.href} className="group/other flex min-h-11 items-center gap-3 rounded-xl">
        <UserAvatar name={other.name} avatarUrl={other.picture} shop={other.shop} />
        <span className="min-w-0">
          <span className="block truncate font-semibold group-[:any-link]/other:group-hover/other:underline">{other.name}</span>
          {rating?.average != null && rating.count > 0 && (
            <Rate className="text-sm">
              {fmt.rating(rating.average)}{" "}
              <span className="font-normal text-ink2">({fmt.number(rating.count)})</span>
            </Rate>
          )}
        </span>
      </MaybeLink>
      {(phone || whatsapp) && (
        <div className="flex flex-wrap gap-2 [&>*]:flex-1">
          {phone && (
            <a href={toTelHref(phone)} className={small}>
              <Phone aria-hidden="true" />
              {t.listing.call}
            </a>
          )}
          {whatsapp && (
            <a href={toWhatsAppHref(whatsapp)} target="_blank" rel="noopener noreferrer" className={small}>
              <MessageCircle aria-hidden="true" />
              WhatsApp
            </a>
          )}
        </div>
      )}
      {!gone && (
        <div className="-ml-3.5 flex flex-wrap">
          <ReportButton targetType={slug ? "shop" : "user"} targetId={slug && shop ? shop.id : counterparty.id} />
          <BlockButton key={String(conversation.blocked)} id={counterparty.id} name={other.name} onChange={onBlock} />
        </div>
      )}
    </div>
  );
}
