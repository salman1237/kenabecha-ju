"use client";

import { CircleCheck, MessageCircle, Phone, Send, SquarePen } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { toast } from "sonner";

import { RestockButton } from "@/components/listings/RestockButton";
import { Button, ButtonLink, buttonVariants } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { FieldError } from "@/components/ui/FormField";
import { textLinkClass } from "@/components/ui/more-link";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { contactSeller, sendMessage } from "@/lib/api/chat";
import { translateApiError } from "@/lib/i18n/errors";
import { toTelHref, toWhatsAppHref } from "@/lib/utils";
import type { Listing } from "@/types/api";

const outlineLink = buttonVariants({ variant: "outline" });
const edgeLink = buttonVariants({ variant: "edge", size: "icon", className: "size-[50px]" });
const loginFor = (listing: Listing) => `/login?next=/listings/${listing.id}`;

/** Goes to the chat about this item, or to the login first. */
function useOpenChat(listing: Listing) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const open = async () => {
    if (!user) return router.push(loginFor(listing));
    setBusy(true);
    try {
      router.push(`/inbox/${(await contactSeller(listing.id)).id}`);
    } catch (err) {
      toast.error(translateApiError(err, t));
      setBusy(false);
    }
  };
  return { open, busy };
}

/** Write, call or WhatsApp. The first message goes out from here, without leaving the item. */
export function ContactPanel({ listing, name }: { listing: Listing; name: string }) {
  const { t } = useLanguage();
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const id = useId();
  const questions = listing.shop ? t.listing.asksShop : t.listing.asks;
  const asks = Object.values(questions);
  const [text, setText] = useState<string>(asks[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chatId, setChatId] = useState<string | null>(null);
  const visitor = !user && !isLoading;
  const chat = useOpenChat(listing);

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (visitor) return router.push(loginFor(listing));
    if (!text.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const chat = await contactSeller(listing.id);
      await sendMessage(chat.id, text.trim());
      setChatId(chat.id);
    } catch (err) {
      setError(translateApiError(err, t));
    } finally {
      setBusy(false);
    }
  };

  const { phone, whatsapp_number: whatsapp } = listing.seller;
  // Nothing to ask about something that is gone, but an old chat about it may go on.
  const gone = listing.status !== "active";
  return (
    <>
      {listing.shop && listing.status === "out_of_stock" && (
        <RestockButton
          key={String(listing.has_pending_restock_request)}
          listingId={listing.id}
          initiallyRequested={user ? (listing.has_pending_restock_request ?? false) : null}
        />
      )}
      {chatId ? (
        <div role="status" className="flex animate-popin items-center gap-3.5 rounded-xl bg-leaf-soft p-4">
          <CircleCheck className="size-[26px] shrink-0 text-leaf" aria-hidden="true" />
          <p className="min-w-0">
            <b className="font-semibold">{t.listing.sentTo.replace("{name}", name)}</b>
            <br />
            <Link href={`/inbox/${chatId}`} className={textLinkClass}>
              {t.listing.openChat}
            </Link>
          </p>
        </div>
      ) : gone ? (
        <Button variant="outline" onClick={chat.open} loading={chat.busy}>
          {!chat.busy && <MessageCircle aria-hidden="true" />}
          {t.listing.message.replace("{name}", name)}
        </Button>
      ) : (
        <form onSubmit={send} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2.5">
          <label htmlFor={id} className="font-semibold">
            {t.listing.message.replace("{name}", name)}
          </label>
          <div className="flex gap-2 rounded-[17px] bg-surface p-1.5 shadow-[inset_0_0_0_1.5px_var(--ctl)] focus-within:shadow-[inset_0_0_0_2.5px_var(--sky)]">
            <input
              id={id}
              value={text}
              maxLength={2000}
              autoComplete="off"
              aria-describedby={error ? `${id}-error` : undefined}
              onChange={(e) => setText(e.target.value)}
              className="min-h-[46px] min-w-0 flex-1 bg-transparent pt-0.5 pl-3 outline-none"
            />
            <Button type="submit" size="sm" loading={busy} disabled={!text.trim()}>
              {!busy && !visitor && <Send aria-hidden="true" />}
              {visitor ? t.listing.logInToSend : t.listing.send}
            </Button>
          </div>
          <FieldError id={`${id}-error`}>{error}</FieldError>
          <div className="flex gap-2 max-md:-mx-[18px] max-md:overflow-x-auto max-md:px-[18px] max-md:py-0.5 max-md:[scrollbar-width:none] md:flex-wrap">
            {asks.map((ask) => (
              <Chip key={ask} onClick={() => setText(ask)}>
                {ask}
              </Chip>
            ))}
          </div>
        </form>
      )}
      {user && (phone || whatsapp) && (
        <div className="grid auto-cols-fr grid-flow-col gap-2.5">
          {phone && (
            <a href={toTelHref(phone)} className={outlineLink}>
              <Phone className="size-5" aria-hidden="true" />
              {t.listing.call}
            </a>
          )}
          {whatsapp && (
            <a
              href={toWhatsAppHref(whatsapp, t.listing.whatsappText.replace("{title}", listing.title))}
              target="_blank"
              rel="noopener noreferrer"
              className={outlineLink}
            >
              <MessageCircle className="size-5" aria-hidden="true" />
              WhatsApp
            </a>
          )}
        </div>
      )}
    </>
  );
}

/** On a phone this takes the place of the bar at the bottom: the price and the way to the seller stay in reach. */
export function PhoneActions({
  listing,
  manages,
  children,
}: {
  listing: Listing;
  manages: boolean;
  children: React.ReactNode;
}) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const chat = useOpenChat(listing);

  return (
    <div
      id="phone-bar"
      className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-line bg-surface px-4 pt-2.5 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] md:hidden"
    >
      <span className="min-w-0 flex-1 overflow-hidden">{children}</span>
      {manages ? (
        <ButtonLink href={`/listings/${listing.id}/edit`}>
          <SquarePen aria-hidden="true" />
          {t.common.edit}
        </ButtonLink>
      ) : (
        <>
          {user && listing.seller.phone && (
            <a href={toTelHref(listing.seller.phone)} aria-label={t.listing.call} className={edgeLink}>
              <Phone className="size-[22px]" aria-hidden="true" />
            </a>
          )}
          <Button onClick={chat.open} loading={chat.busy}>
            {!chat.busy && <MessageCircle aria-hidden="true" />}
            {t.listing.chat}
          </Button>
        </>
      )}
    </div>
  );
}
