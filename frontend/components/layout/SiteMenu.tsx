"use client";

import {
  Bookmark,
  Languages,
  LayoutDashboard,
  LogOut,
  Newspaper,
  Settings,
  Shield,
  Store,
  Tag,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { ManagedLink } from "@/components/layout/ManagedLink";
import { NavIcon } from "@/components/layout/NavIcon";
import { ThemeToggle } from "@/components/theme-toggle";
import { ButtonLink } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useNavigation } from "@/context/NavigationContext";
import { menusAt, navLabel, visibleLinks } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const rowClass =
  "flex min-h-12 w-full items-center gap-3 rounded-[13px] px-3 pt-0.5 text-left leading-tight font-medium transition-colors hover:bg-sunk aria-[current=page]:bg-flower-soft aria-[current=page]:text-flower-ink [&_svg]:-mt-0.5 [&_svg]:size-5 [&_svg]:shrink-0";

/** Links of the managed menu that have a place of their own in the header or in the list of my things. */
const PLACED = ["/listings/new", "/inbox", "/shops/dashboard", "/dashboard"];

/** The managed links that are left for the row of words in the header. */
export function useHeaderLinks() {
  const { user } = useAuth();
  const navigation = useNavigation();
  const [menu] = menusAt(navigation, "navbar");
  return (menu ? visibleLinks(menu, Boolean(user)) : []).filter((link) => !PLACED.includes(link.href));
}

/** Everything a person can reach, in one list: behind the picture in the header, and behind "Account" on a phone. */
export function SiteMenu({ close }: { close: () => void }) {
  const { user, isLoading, logout } = useAuth();
  const { locale, setLocale, t } = useLanguage();
  const { navbar_controls: controls } = useNavigation();
  const links = useHeaderLinks();
  const path = usePathname();

  const mine: [string, string, LucideIcon][] = [
    ["/dashboard", t.nav.overview, LayoutDashboard],
    ["/dashboard/listings", t.nav.myListings, Tag],
    ["/shops/dashboard", t.nav.myShops, Store],
    ["/shops/dashboard/posts", t.nav.shopPosts, Newspaper],
    ["/dashboard/saved", t.nav.saved, Bookmark],
    ["/dashboard/settings", t.nav.settings, Settings],
  ];

  return (
    <div className="grid gap-1 p-2">
      {user && (
        <Link
          href={`/profile/${user.id}`}
          onClick={close}
          className="mb-1 flex min-h-16 items-center gap-3 rounded-xl px-3 transition-colors hover:bg-sunk"
        >
          <UserAvatar name={user.full_name} avatarUrl={user.avatar_url} sizes="44px" />
          <span className="min-w-0">
            <span className="block truncate font-semibold">{user.full_name}</span>
            <span className="block text-sm text-ink2">{t.nav.viewProfile}</span>
          </span>
        </Link>
      )}
      {!user && !isLoading && (
        <div className="grid grid-cols-2 gap-2.5 p-1.5 pb-2.5">
          <ButtonLink variant="outline" onClick={close} href="/login">
            {t.nav.login}
          </ButtonLink>
          <ButtonLink onClick={close} href="/signup">
            {t.nav.signup}
          </ButtonLink>
        </div>
      )}

      {user && (
        <nav aria-label={t.nav.account}>
          {mine.map(([href, label, Icon]) => (
            <Link
              key={href}
              href={href}
              onClick={close}
              aria-current={path === href ? "page" : undefined}
              className={rowClass}
            >
              <Icon aria-hidden="true" />
              {label}
            </Link>
          ))}
          {user.role !== "user" && (
            <Link
              // A moderator has no overview: their work starts at the reports.
              href={user.role === "admin" ? "/admin" : "/admin/reports"}
              onClick={close}
              aria-current={path.startsWith("/admin") ? "page" : undefined}
              className={rowClass}
            >
              <Shield aria-hidden="true" />
              {t.nav.admin}
            </Link>
          )}
        </nav>
      )}

      {/* From lg up these stand in the header. */}
      {links.length > 0 && (
        <nav aria-label={t.nav.main} className={cn("lg:hidden", user && "mt-1 border-t border-line pt-2")}>
          {links.map((link) => (
            <ManagedLink
              key={link.id}
              href={link.href}
              onClick={close}
              aria-current={path === link.href ? "page" : undefined}
              className={rowClass}
            >
              <NavIcon name={link.icon} />
              {navLabel(link, locale, t)}
            </ManagedLink>
          ))}
        </nav>
      )}

      <div className="mt-1 border-t border-line pt-2">
        {controls.language !== false && (
          <button
            type="button"
            title={t.nav.switchLanguageLabel}
            lang={locale === "en" ? "bn" : "en"}
            onClick={() => setLocale(locale === "en" ? "bn" : "en")}
            className={rowClass}
          >
            <Languages aria-hidden="true" />
            {t.nav.switchLanguage}
          </button>
        )}
        {controls.theme !== false && <ThemeToggle labelled className={cn(rowClass, "justify-start text-base")} />}
        {user && (
          <button
            type="button"
            onClick={() => {
              close();
              logout();
            }}
            className={cn(rowClass, "text-brick hover:bg-brick-soft")}
          >
            <LogOut aria-hidden="true" />
            {t.nav.logout}
          </button>
        )}
      </div>
    </div>
  );
}
