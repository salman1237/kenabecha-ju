"use client";

import { Menu, MessageCircle, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { BrandMark } from "@/components/layout/BrandMark";
import { ManagedLink } from "@/components/layout/ManagedLink";
import { SearchBox } from "@/components/layout/SearchBox";
import { SiteMenu, useHeaderLinks } from "@/components/layout/SiteMenu";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, ButtonLink } from "@/components/ui/button";
import { Count } from "@/components/ui/count";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PriceTag } from "@/components/ui/price-tag";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useNavigation } from "@/context/NavigationContext";
import { useHiddenOnScroll } from "@/hooks/useHiddenOnScroll";
import { useUnreadMessageCount } from "@/hooks/useConversations";
import { menusAt, navLabel, visibleLinks } from "@/lib/navigation";
import { isAdmin, isAuth, isForm, isOpenChat, isWorkspace } from "@/lib/shell";
import { cn } from "@/lib/utils";

/** The header. Its links are data from the admin panel; search, language, theme and bell can be switched off there. */
export function Navbar() {
  const { user, isLoading } = useAuth();
  const { locale, setLocale, t, fmt } = useLanguage();
  const navigation = useNavigation();
  const controls = navigation.navbar_controls;
  const links = useHeaderLinks();
  const path = usePathname();
  const unread = useUnreadMessageCount();
  const hidden = useHiddenOnScroll();
  const [menuOpen, setMenuOpen] = useState(false);

  const [menu] = menusAt(navigation, "navbar");
  const managed = menu ? visibleLinks(menu, Boolean(user)) : [];
  const sell = managed.find((link) => link.href === "/listings/new");
  const inbox = managed.find((link) => link.href === "/inbox");

  if (isAuth(path) || isAdmin(path)) return null;

  // The home page has the search in its first screen, and a workspace searches its own lists.
  const work = isWorkspace(path);
  const search = controls.search !== false && path !== "/" && !work && !isForm(path);
  const isCurrent = (href: string) =>
    path === href ||
    (!isForm(path) && (href === "/shops" ? path.startsWith("/shops/") && !work : path.startsWith(`${href}/`)));

  return (
    <header
      data-hidden={hidden || undefined}
      className={cn(
        "sticky top-0 z-40 border-b border-line bg-surface max-md:transition-transform max-md:duration-300 max-md:ease-glide max-md:not-focus-within:data-hidden:-translate-y-full",
        isOpenChat(path) && "max-md:hidden",
      )}
    >
      <div
        className={cn(
          "wrap flex h-[66px] items-center gap-2 md:h-[78px] md:gap-3 xl:gap-[22px]",
          work && "max-w-none md:pr-8 md:pl-[26px]",
        )}
      >
        <Link href="/" aria-label={t.nav.homeLabel} className="flex min-h-11 min-w-11 shrink-0 items-center gap-2.5">
          <BrandMark />
          <span
            className={cn(
              "pt-1 text-2xl leading-none font-[760] tracking-[-0.02em] [font-stretch:106%] bn:tracking-normal",
              search && "max-md:hidden",
            )}
          >
            {t.nav.brand}
          </span>
          <PriceTag size="xs" className={cn("-ml-[3px] max-[21.4375rem]:hidden", search && "max-xl:hidden")}>
            {t.nav.brandTag}
          </PriceTag>
        </Link>

        {links.length > 0 && (
          // A link that finds no room wraps out of sight instead of squeezing the others. It is still in the menu.
          <nav aria-label={t.nav.main} className="flex h-[46px] min-w-0 flex-wrap gap-0.5 overflow-hidden max-lg:hidden">
            {links.map((link) => (
              <ManagedLink
                key={link.id}
                href={link.href}
                aria-current={isCurrent(link.href) ? "page" : undefined}
                className="inline-flex h-[46px] items-center rounded-[12px] px-2.5 pt-0.5 font-[580] whitespace-nowrap transition-colors -outline-offset-2 hover:bg-sunk aria-[current=page]:bg-flower-soft aria-[current=page]:text-flower-ink xl:px-[13px]"
              >
                {navLabel(link, locale, t)}
              </ManagedLink>
            ))}
          </nav>
        )}

        {search ? <SearchBox className="flex-1 md:min-w-40" /> : <span className="flex-1" />}

        <div className="flex shrink-0 items-center gap-0.5 md:gap-1">
          {controls.language !== false && (
            <Button
              variant="ghost"
              size="sm"
              className={cn("px-3 font-[580] max-md:hidden", user && "max-xl:hidden")}
              lang={locale === "en" ? "bn" : "en"}
              title={t.nav.switchLanguageLabel}
              onClick={() => setLocale(locale === "en" ? "bn" : "en")}
            >
              {t.nav.switchLanguage}
            </Button>
          )}
          {controls.theme !== false && <ThemeToggle className={cn("max-md:hidden", user && "max-xl:hidden")} />}

          {isLoading && <span className="size-11 md:w-52" aria-hidden="true" />}
          {user && (
            <>
              {inbox && (
                <ButtonLink
                  variant="ghost"
                  size="icon"
                  className="relative max-md:hidden"
                  href="/inbox"
                  aria-label={
                    unread > 0
                      ? `${navLabel(inbox, locale, t)}, ${fmt.number(unread)} ${t.nav.unread}`
                      : navLabel(inbox, locale, t)
                  }
                >
                  <MessageCircle className="size-[22px]" aria-hidden="true" />
                  <Count value={unread} className="absolute top-0.5 right-0 ring-2 ring-surface" />
                </ButtonLink>
              )}
              {controls.notifications !== false && <NotificationBell />}
              {sell && path !== "/listings/new" && (
                <ButtonLink
                  size="sm"
                  className="mx-2 max-md:hidden"
                  href="/listings/new"
                >
                  <Plus className="size-[19px]" aria-hidden="true" />
                  {navLabel(sell, locale, t)}
                </ButtonLink>
              )}
              <Popover open={menuOpen} onOpenChange={setMenuOpen}>
                <PopoverTrigger
                  aria-label={t.nav.accountMenu}
                  className="shrink-0 rounded-full transition-shadow hover:shadow-[0_0_0_3px_var(--line)] max-md:hidden"
                >
                  <UserAvatar name={user.full_name} avatarUrl={user.avatar_url} sizes="44px" />
                </PopoverTrigger>
                <PopoverContent className="md:w-72">
                  <SiteMenu close={() => setMenuOpen(false)} />
                </PopoverContent>
              </Popover>
            </>
          )}
          {!user && !isLoading && (
            <>
              <ButtonLink variant="ghost" size="sm" href="/login">
                {t.nav.login}
              </ButtonLink>
              <ButtonLink size="sm" className="ml-1 max-md:hidden" href="/signup">
                {t.nav.signup}
              </ButtonLink>
              <Popover open={menuOpen} onOpenChange={setMenuOpen}>
                <PopoverTrigger
                  aria-label={t.nav.menu}
                  className="max-md:hidden lg:hidden"
                  render={<Button variant="ghost" size="icon" />}
                >
                  <Menu className="size-[22px]" aria-hidden="true" />
                </PopoverTrigger>
                <PopoverContent className="md:w-72">
                  <SiteMenu close={() => setMenuOpen(false)} />
                </PopoverContent>
              </Popover>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
