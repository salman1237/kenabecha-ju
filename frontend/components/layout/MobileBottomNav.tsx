"use client";

import { CircleUser, House, MessageCircle, Plus, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { SiteMenu } from "@/components/layout/SiteMenu";
import { Count } from "@/components/ui/count";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useLanguage } from "@/context/LanguageContext";
import { useUnreadMessageCount } from "@/hooks/useConversations";
import { isAdmin, isAuth, isListing, isOpenChat, isWorkspace } from "@/lib/shell";

const itemClass =
  "relative flex min-h-[54px] w-full flex-col items-center gap-[3px] rounded-[12px] pt-1.5 text-xs leading-[1.1] font-[580] text-ink2 -outline-offset-2 aria-[current=page]:text-flower-ink [&_svg]:size-[23px]";

/** The bar at the bottom of a phone, where the thumb is. Not over an open chat, which has its own line to write in. */
export function MobileBottomNav() {
  const path = usePathname();
  const { t, fmt } = useLanguage();
  const unread = useUnreadMessageCount();
  const [open, setOpen] = useState(false);

  if (isAdmin(path) || isAuth(path) || isOpenChat(path)) return null;

  const selling = path === "/listings/new";
  const here = {
    home: path === "/",
    browse: /^\/(listings|shops|posts)(\/|$)/.test(path) && !selling && !isWorkspace(path),
    inbox: path === "/inbox",
    account: /^\/(dashboard|profile|shops\/(dashboard|invites))(\/|$)/.test(path),
  };

  const space = (
    <div className="h-[calc(4.375rem+env(safe-area-inset-bottom,0px))] shrink-0 md:hidden" aria-hidden="true" />
  );
  if (isListing(path)) return space;

  return (
    <>
      {/* Keeps the last lines of a page clear of the bar. */}
      {space}
      <nav
        id="phone-bar"
        aria-label={t.nav.quickLinks}
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-surface px-1.5 pt-1.5 pb-[calc(9px+env(safe-area-inset-bottom,0px))] md:hidden"
      >
        <Link href="/" aria-current={here.home ? "page" : undefined} className={itemClass}>
          <House aria-hidden="true" />
          {t.nav.home}
        </Link>
        <Link href="/listings" aria-current={here.browse ? "page" : undefined} className={itemClass}>
          <Search aria-hidden="true" />
          {t.nav.browseShort}
        </Link>
        <Link href="/listings/new" aria-current={selling ? "page" : undefined} className={itemClass}>
          <span className="-mt-1 grid h-[34px] w-[42px] place-items-center rounded-[13px] bg-flower text-on-flower [&_svg]:size-5">
            <Plus aria-hidden="true" />
          </span>
          {t.nav.sellShort}
        </Link>
        <Link
          href="/inbox"
          aria-current={here.inbox ? "page" : undefined}
          aria-label={unread > 0 ? `${t.nav.inbox}, ${fmt.number(unread)} ${t.nav.unread}` : undefined}
          className={itemClass}
        >
          <MessageCircle aria-hidden="true" />
          {t.nav.inbox}
          <Count value={unread} className="absolute top-0 left-1/2 ml-1 ring-2 ring-surface" />
        </Link>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger aria-current={here.account ? "page" : undefined} className={itemClass}>
            <CircleUser aria-hidden="true" />
            {t.nav.account}
          </SheetTrigger>
          <SheetContent side="bottom" className="pb-[env(safe-area-inset-bottom,0px)]">
            <SheetTitle className="t-h3 flex min-h-[74px] items-center pr-16 pl-5">{t.nav.menu}</SheetTitle>
            <SiteMenu close={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </nav>
    </>
  );
}
