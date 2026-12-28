"use client";

import { Bell, ChevronDown, ExternalLink, ImageUp, Moon, Plus, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { ColumnEditor, LinkEditor } from "@/components/admin/NavDialogs";
import { OrderRow, RowActions } from "@/components/admin/OrderRow";
import { BrandMark } from "@/components/layout/BrandMark";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-button";
import { ErrorState } from "@/components/ui/ErrorState";
import { FieldGroup, FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import { PageTitle } from "@/components/ui/page-title";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { SortableList } from "@/components/ui/sortable-list";
import { Switch } from "@/components/ui/switch";
import { PhoneApp } from "@/components/admin/PhoneApp";
import { useLanguage } from "@/context/LanguageContext";
import {
  deleteLink,
  deleteMenu,
  getAdminNavigation,
  reorderLinks,
  reorderMenus,
  setNavbarControls,
  updateLink,
  updateMenu,
  updateSiteInfo,
  uploadSiteLogo,
} from "@/lib/api/navigation";
import { translateApiError } from "@/lib/i18n/errors";
import { navLabel } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import type { NavLink, NavMenu, Navigation, SiteInfo } from "@/types/api";

const CONTROLS = ["search", "language", "theme", "notifications"] as const;
type Control = (typeof CONTROLS)[number];

const inOrder = <T extends { sort_order: number }>(rows: T[]) => [...rows].sort((a, b) => a.sort_order - b.sort_order);

/** What the switches and links below come to. */
function BarPreview({ links, isOn }: { links: NavLink[]; isOn: (control: Control) => boolean }) {
  const { t, locale } = useLanguage();
  return (
    <section aria-labelledby="bar">
      <h2 id="bar" className="mb-2.5 font-semibold">
        {t.admin.barNow}
      </h2>
      <div className="flex items-center gap-5 overflow-hidden rounded-[18px] border border-line bg-surface px-[18px] py-3">
        <span className="flex shrink-0 items-center gap-2 text-xl font-bold">
          <BrandMark className="size-[34px]" />
          KenaBecha
        </span>
        <span className="flex min-w-0 flex-1 gap-5 overflow-hidden font-[580] whitespace-nowrap max-md:hidden">
          {links
            .filter((l) => l.is_active && l.visibility !== "signed_in")
            .map((l) => (
              <span key={l.id}>{navLabel(l, locale, t)}</span>
            ))}
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-4">
          {isOn("search") && (
            <span className="flex items-center gap-2 rounded-[12px] bg-sunk py-2 pr-10 pl-3.5 text-ink2 max-lg:hidden">
              <Search className="size-[18px]" aria-hidden="true" />
              {t.nav.searchPlaceholder}
            </span>
          )}
          {isOn("language") && <span lang={locale === "bn" ? "en" : "bn"}>{locale === "bn" ? "English" : "বাংলা"}</span>}
          {isOn("theme") && <Moon className="size-[21px]" aria-hidden="true" />}
          {isOn("notifications") && <Bell className="size-[21px]" aria-hidden="true" />}
        </span>
      </div>
    </section>
  );
}

function Brand({ info, onSaved }: { info: SiteInfo; onSaved: (info: SiteInfo) => void }) {
  const { t } = useLanguage();
  const input = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState(info.contact_email ?? "");
  const [whatsapp, setWhatsapp] = useState(info.whatsapp_number ?? "");
  const [social, setSocial] = useState(Object.entries(info.social_links));
  const [busy, setBusy] = useState<"logo" | "rest" | null>(null);

  const run = async (kind: "logo" | "rest", work: () => Promise<SiteInfo>) => {
    setBusy(kind);
    try {
      onSaved(await work());
      toast.success(t.admin.siteSaved);
    } catch (err) {
      toast.error(translateApiError(err, t));
    } finally {
      setBusy(null);
    }
  };
  const write = (i: number, part: 0 | 1, text: string) =>
    setSocial((rows) => rows.map((row, at) => (at === i ? (part ? [row[0], text] : [text, row[1]]) : row)));

  return (
    <Panel aria-labelledby="brand">
      <form
        noValidate
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          run("rest", () =>
            updateSiteInfo({
              contact_email: email.trim() || null,
              whatsapp_number: whatsapp.trim() || null,
              social_links: Object.fromEntries(
                social.map(([name, url]) => [name.trim(), url.trim()]).filter(([name, url]) => name && url),
              ),
            }),
          );
        }}
      >
        <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
          <div className="flex items-center gap-4">
            <BrandMark className="size-16" />
            <div>
              <Button type="button" variant="outline" size="sm" loading={busy === "logo"} onClick={() => input.current?.click()}>
                {busy !== "logo" && <ImageUp aria-hidden="true" />}
                {t.admin.changeLogo}
              </Button>
              <p className="mt-1.5 text-sm text-ink2">{t.admin.logoHint}</p>
            </div>
            <input
              ref={input}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) run("logo", () => uploadSiteLogo(file));
              }}
            />
          </div>
          <FormField label={t.admin.contactEmail} htmlFor="contact-email" optional>
            <Input id="contact-email" type="email" maxLength={255} value={email} onChange={(e) => setEmail(e.target.value)} />
          </FormField>
          <FormField label="WhatsApp" htmlFor="contact-whatsapp" optional>
            <Input
              id="contact-whatsapp"
              type="tel"
              maxLength={30}
              placeholder="01XXXXXXXXX"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
            />
          </FormField>
        </div>
        <FieldGroup label={t.admin.social} hint={t.admin.socialHint}>
          <div className="grid gap-2">
            {social.map(([name, url], i) => (
              <div key={i} className="flex flex-wrap items-center gap-2">
                <Input
                  aria-label={t.admin.socialName}
                  placeholder="Facebook"
                  value={name}
                  onChange={(e) => write(i, 0, e.target.value)}
                  className="w-40"
                />
                <Input
                  aria-label={t.admin.address}
                  type="url"
                  placeholder="https://facebook.com/…"
                  value={url}
                  onChange={(e) => write(i, 1, e.target.value)}
                  className="min-w-0 flex-[1_1_200px]"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t.admin.deleteName.replace("{name}", name || t.admin.social)}
                  onClick={() => setSocial((rows) => rows.filter((_, at) => at !== i))}
                >
                  <X aria-hidden="true" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-fit"
              onClick={() => setSocial((rows) => [...rows, ["", ""]])}
            >
              <Plus aria-hidden="true" />
              {t.admin.addSocial}
            </Button>
          </div>
        </FieldGroup>
        <Button type="submit" className="w-fit" loading={busy === "rest"}>
          {t.common.save}
        </Button>
      </form>
    </Panel>
  );
}

export function NavigationAdmin() {
  const { t, fmt, locale } = useLanguage();
  const router = useRouter();
  const [navigation, setNavigation] = useState<Navigation | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [link, setLink] = useState<{ link?: NavLink; menu: NavMenu } | null>(null);
  const [column, setColumn] = useState<{ menu?: NavMenu } | null>(null);
  const [deleting, setDeleting] = useState<{ link?: NavLink; menu?: NavMenu; name: string } | null>(null);
  const [asking, setAsking] = useState(false);

  const load = useCallback(
    () =>
      getAdminNavigation().then(
        (next) => {
          setNavigation(next);
          setFailed(false);
        },
        () => setFailed(true),
      ),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);

  /** Loads it again, also for the header and footer that are waiting outside the admin pages. */
  const reload = async () => {
    await load();
    router.refresh();
  };
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await work();
    } catch (err) {
      toast.error(translateApiError(err, t));
    }
    await reload();
    setBusy(false);
  };
  const put = (change: (menu: NavMenu) => NavMenu) =>
    setNavigation((now) => now && { ...now, menus: now.menus.map(change) });

  if (!navigation)
    return (
      <>
        <PageTitle>{t.admin.navigation}</PageTitle>
        {failed ? (
          <ErrorState onRetry={load} />
        ) : (
          <div className="grid gap-5" aria-busy="true" aria-label={t.common.loading}>
            <Skeleton className="h-16 rounded-[18px]" />
            <Skeleton className="h-72 rounded-3xl" />
            <Skeleton className="h-72 rounded-3xl" />
          </div>
        )}
      </>
    );

  const bars = inOrder(navigation.menus.filter((m) => m.location === "navbar"));
  const columns = inOrder(navigation.menus.filter((m) => m.location === "footer"));
  const isOn = (control: Control) => navigation.navbar_controls[control] !== false;

  const ask = (what: { link?: NavLink; menu?: NavMenu }) => {
    setDeleting({ ...what, name: navLabel((what.link ?? what.menu)!, locale, t) });
    setAsking(true);
  };

  const links = (menu: NavMenu) => {
    const rows = inOrder(menu.links);
    const ids = rows.map((l) => l.id);
    const order = (next: string[]) => {
      put((m) => (m.id === menu.id ? { ...m, links: m.links.map((l) => ({ ...l, sort_order: next.indexOf(l.id) })) } : m));
      run(() => reorderLinks(menu.id, next));
    };
    return (
      <>
        {rows.length > 0 && (
          <SortableList ids={ids} onReorder={order} disabled={busy} className="grid gap-2">
            {rows.map((l) => {
              const name = navLabel(l, locale, t);
              return (
                <OrderRow
                  key={l.id}
                  id={l.id}
                  ids={ids}
                  name={name}
                  onOrder={order}
                  disabled={busy}
                  faded={!l.is_active}
                  actions={
                    <RowActions
                      name={name}
                      active={l.is_active}
                      disabled={busy}
                      onEdit={() => setLink({ link: l, menu })}
                      onToggle={() => run(() => updateLink(l.id, { is_active: !l.is_active }))}
                      onDelete={() => ask({ link: l })}
                    />
                  }
                >
                  <span className="min-w-0">
                    <b className="flex items-center gap-1.5 leading-snug font-semibold wrap-break-word">
                      {name}
                      {!l.href.startsWith("/") && <ExternalLink className="size-4 shrink-0 text-ink2" aria-hidden="true" />}
                    </b>
                    <span className="block text-sm wrap-anywhere text-ink2">
                      {l.href} · {l.is_active ? t.navVisibility[l.visibility] : t.admin.hidden}
                    </span>
                  </span>
                </OrderRow>
              );
            })}
          </SortableList>
        )}
        <Button variant="ghost" size="sm" className="mt-1.5" onClick={() => setLink({ menu })}>
          <Plus aria-hidden="true" />
          {t.admin.addLink}
        </Button>
      </>
    );
  };

  const columnIds = columns.map((m) => m.id);
  const orderColumns = (next: string[]) => {
    put((m) => (m.location === "footer" ? { ...m, sort_order: next.indexOf(m.id) } : m));
    run(() => reorderMenus("footer", next));
  };

  return (
    <>
      <PageTitle lead={t.admin.navigationLead}>{t.admin.navigation}</PageTitle>
      <BarPreview links={bars.flatMap((m) => inOrder(m.links))} isOn={isOn} />

      <div className="mt-[30px] grid grid-cols-[minmax(0,1fr)] items-start gap-[22px] xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <section aria-labelledby="bar-links">
          <h2 id="bar-links" className="t-h3 mb-3">
            {t.admin.barLinks}
          </h2>
          {bars.map((menu) => (
            <div key={menu.id}>{links(menu)}</div>
          ))}
        </section>
        <Panel aria-labelledby="bar-buttons">
          <h2 id="bar-buttons" className="t-h3 mb-3">
            {t.admin.barButtons}
          </h2>
          {CONTROLS.map((control) => (
            <label key={control} className="flex cursor-pointer items-center gap-4 border-t border-line py-3">
              <Switch
                checked={isOn(control)}
                disabled={busy}
                onCheckedChange={(on) =>
                  run(async () => {
                    const navbar_controls = await setNavbarControls({ [control]: on });
                    setNavigation((now) => now && { ...now, navbar_controls });
                  })
                }
              />
              <span>
                <b className="block font-semibold">{t.navControls[control].label}</b>
                <span className="block text-sm text-ink2">{t.navControls[control].hint}</span>
              </span>
            </label>
          ))}
        </Panel>
      </div>

      <section aria-labelledby="columns" className="mt-10">
        <h2 id="columns" className="t-h3 mb-3.5">
          {t.admin.footerColumns}
        </h2>
        <SortableList ids={columnIds} onReorder={orderColumns} disabled={busy} className="grid max-w-[860px] gap-2">
          {columns.map((menu) => {
            const name = navLabel(menu, locale, t);
            const isOpen = open === menu.id;
            return (
              <OrderRow
                key={menu.id}
                id={menu.id}
                ids={columnIds}
                name={name}
                onOrder={orderColumns}
                disabled={busy}
                faded={!menu.is_active}
                actions={
                  <RowActions
                    name={name}
                    active={menu.is_active}
                    disabled={busy}
                    onEdit={() => setColumn({ menu })}
                    onToggle={() => run(() => updateMenu(menu.id, { is_active: !menu.is_active }))}
                    onDelete={() => ask({ menu })}
                  />
                }
                below={isOpen && <div className="mt-1.5 mb-3 ml-4 animate-rise md:ml-10">{links(menu)}</div>}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : menu.id)}
                  className="min-h-11 w-full min-w-0 text-left"
                >
                  <span className="flex items-center gap-1.5">
                    <b className="leading-snug font-semibold wrap-break-word">{name}</b>
                    <ChevronDown
                      className={cn("size-[18px] shrink-0 text-ink2 transition-transform duration-200", isOpen && "rotate-180")}
                      aria-hidden="true"
                    />
                  </span>
                  <span className="block text-sm text-ink2">
                    {!menu.is_active && `${t.admin.hidden}, `}
                    {fmt.count(menu.links.length, t.admin.linkCount)}
                  </span>
                </button>
              </OrderRow>
            );
          })}
        </SortableList>
        <Button variant="outline" className="mt-3.5" onClick={() => setColumn({})}>
          <Plus aria-hidden="true" />
          {t.admin.addColumn}
        </Button>
      </section>

      <h2 id="brand" className="t-h3 mt-10 mb-3.5">
        {t.admin.brand}
      </h2>
      <Brand
        info={navigation.site_info}
        onSaved={(site_info) => {
          setNavigation((now) => now && { ...now, site_info });
          router.refresh();
        }}
      />

      <h2 id="phone-app" className="t-h3 mt-10 mb-3.5">
        {t.admin.app}
      </h2>
      <PhoneApp info={navigation.site_info} onSaved={(site_info) => setNavigation((now) => now && { ...now, site_info })} />

      {link && (
        <LinkEditor
          {...link}
          onClose={() => setLink(null)}
          onSaved={() => {
            setLink(null);
            reload();
          }}
        />
      )}
      {column && (
        <ColumnEditor
          {...column}
          onClose={() => setColumn(null)}
          onSaved={() => {
            setColumn(null);
            reload();
          }}
        />
      )}
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={t.admin.deleteQuestion.replace("{title}", deleting?.name ?? "")}
        body={
          deleting?.menu ? fmt.count(deleting.menu.links.length, t.admin.deleteColumnBody) : t.admin.deleteLinkBody
        }
        action={t.common.delete}
        onConfirm={async () => {
          if (deleting?.link) await deleteLink(deleting.link.id);
          else if (deleting?.menu) await deleteMenu(deleting.menu.id);
          await reload();
        }}
      />
    </>
  );
}
