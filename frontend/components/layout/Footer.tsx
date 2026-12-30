"use client";

// Lucide has no logos of other companies, so these are the nearest general pictures. Every link says its name.
import { Briefcase, Camera, Globe, Handshake, Mail, MessageCircle, Send, Smartphone, Video, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { BrandMark } from "@/components/layout/BrandMark";
import { ManagedLink } from "@/components/layout/ManagedLink";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useNavigation } from "@/context/NavigationContext";
import { menusAt, navLabel, visibleLinks } from "@/lib/navigation";
import { PLAY_URL } from "@/lib/phoneApp";
import { isAuth, isWorkspace } from "@/lib/shell";
import { toWhatsAppHref } from "@/lib/utils";

/** By the name the admin gives a link. An unknown name still shows, with a globe. */
const SOCIAL: Record<string, LucideIcon> = {
  instagram: Camera,
  twitter: Send,
  x: Send,
  linkedin: Briefcase,
  youtube: Video,
};

/** Never animated: a link at the end of the page must not need JavaScript to be seen. */
export function Footer() {
  const { t, fmt, locale } = useLanguage();
  const { user } = useAuth();
  const navigation = useNavigation();
  const path = usePathname();
  if (isWorkspace(path) || isAuth(path)) return null;

  const { contact_email, whatsapp_number, social_links } = navigation.site_info;
  const contacts: [string, string, LucideIcon][] = [];
  if (contact_email) contacts.push([contact_email, `mailto:${contact_email}`, Mail]);
  const whatsapp = whatsapp_number && toWhatsAppHref(whatsapp_number);
  if (whatsapp) contacts.push(["WhatsApp", whatsapp, MessageCircle]);
  for (const [name, href] of Object.entries(social_links))
    contacts.push([name.charAt(0).toUpperCase() + name.slice(1), href, SOCIAL[name.toLowerCase()] ?? Globe]);

  const columns = menusAt(navigation, "footer")
    .map((column) => ({ column, links: visibleLinks(column, Boolean(user)) }))
    .filter(({ links }) => links.length > 0);

  return (
    <footer className="bg-pad text-on-pad" aria-label={t.footer.label}>
      {/* Room at the end of the page for the "Ask" button that floats there. */}
      <div className="wrap pt-14 pb-24 md:pb-9">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(calc(50%-12px),200px),1fr))] gap-6 md:gap-10">
          <div className="min-w-0">
            <Link href="/" aria-label={t.nav.homeLabel} className="inline-flex min-h-11 items-center gap-2.5">
              <BrandMark onPad className="size-11" />
              <span className="pt-1 text-2xl leading-none font-[760] tracking-[-0.02em] [font-stretch:106%] bn:tracking-normal">
                {t.nav.brand}
              </span>
            </Link>
            <p className="mt-3.5 text-balance text-on-pad2">{t.footer.address}</p>
            {contacts.length > 0 && (
              <ul className="mt-3 -ml-2.5 flex flex-wrap" aria-label={t.footer.contact}>
                {contacts.map(([name, href, Icon]) => (
                  <li key={name}>
                    <a
                      href={href}
                      aria-label={name}
                      title={name}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="grid size-11 place-items-center rounded-md text-on-pad2 transition-colors hover:bg-pad2 hover:text-on-pad"
                    >
                      <Icon className="size-[22px]" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <a
              href={PLAY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex min-h-[54px] items-center gap-3 rounded-lg bg-pad2 py-1.5 pr-5 pl-4 transition-shadow hover:shadow-[inset_0_0_0_1.5px_var(--on-pad2)]"
            >
              <Smartphone className="size-6 shrink-0" aria-hidden="true" />
              <span className="pt-0.5 leading-[1.25]">
                <span className="block text-[0.875rem] text-on-pad2">{t.phoneApp.badge}</span>
                <span className="block font-[580]">{t.phoneApp.store}</span>
              </span>
              <span className="sr-only"> ({t.common.newTab})</span>
            </a>
          </div>

          {columns.map(({ column, links }) => (
            <div key={column.id} className="min-w-0">
              <h2 className="mb-1.5 pt-2.5 font-[650]">{navLabel(column, locale, t)}</h2>
              <ul>
                {links.map((link) => (
                  <li key={link.id}>
                    <ManagedLink
                      href={link.href}
                      className="inline-flex min-h-11 items-center text-on-pad2 underline-offset-4 hover:text-on-pad hover:underline"
                    >
                      {navLabel(link, locale, t)}
                    </ManagedLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-9 flex flex-wrap gap-x-10 gap-y-2 border-t border-pad-line pt-5 text-on-pad2">
          <p>
            © {fmt.plainNumber(new Date().getFullYear())} {t.footer.name}. {t.footer.rights}
          </p>
          <p className="flex gap-2 text-on-pad">
            <Handshake className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            {t.footer.noPayments}
          </p>
        </div>
      </div>
    </footer>
  );
}
