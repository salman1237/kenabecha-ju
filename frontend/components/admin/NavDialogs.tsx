"use client";

import { useState } from "react";
import { toast } from "sonner";

import { NAV_ICONS, type NavIconName } from "@/components/layout/NavIcon";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FieldError, FieldGroup, FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useLanguage } from "@/context/LanguageContext";
import { createLink, createMenu, updateLink, updateMenu } from "@/lib/api/navigation";
import { LOCALES, type Locale } from "@/lib/i18n/config";
import { translateApiError } from "@/lib/i18n/errors";
import { navLabel } from "@/lib/navigation";
import { bn } from "@/messages/bn";
import { en } from "@/messages/en";
import type { NavLink, NavMenu, NavVisibility } from "@/types/api";

const MESSAGES = { en, bn };
const VISIBILITIES: NavVisibility[] = ["always", "signed_in", "signed_out"];

type Labels = Record<Locale, string>;

const labelsOf = (item?: NavLink | NavMenu): Labels => {
  const text = (locale: Locale) => (typeof item?.label?.[locale] === "string" ? (item.label[locale] as string) : "");
  return { en: text("en"), bn: text("bn") };
};
/** Only what was written: a language that is missing keeps the wording that comes with the site. */
const written = (labels: Labels) =>
  Object.fromEntries(LOCALES.map((l) => [l, labels[l].trim()]).filter(([, text]) => text)) as Record<string, string>;

function LabelFields({ item, labels, onChange }: { item?: NavLink | NavMenu; labels: Labels; onChange: (labels: Labels) => void }) {
  const { t } = useLanguage();
  return (
    <div className="grid gap-[18px] sm:grid-cols-2">
      {LOCALES.map((locale) => (
        <FormField key={locale} label={locale === "en" ? t.admin.textEnglish : t.admin.textBangla} htmlFor={`label-${locale}`}>
          <Input
            id={`label-${locale}`}
            lang={locale}
            value={labels[locale]}
            placeholder={item?.translation_key ? navLabel({ ...item, label: {} }, locale, MESSAGES[locale]) : undefined}
            onChange={(e) => onChange({ ...labels, [locale]: e.target.value })}
          />
        </FormField>
      ))}
    </div>
  );
}

/** The frame of both forms: saving, its error and the two buttons. */
function NavForm({
  title,
  lead,
  submit,
  onClose,
  onSubmit,
  children,
}: {
  title: string;
  lead?: string;
  submit: string;
  onClose: () => void;
  /** Returns nothing when a field still has to be filled in. */
  onSubmit: () => Promise<unknown> | undefined;
  children: React.ReactNode;
}) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="wrap-break-word">{title}</DialogTitle>
          {lead && <DialogDescription>{lead}</DialogDescription>}
        </DialogHeader>
        <form
          noValidate
          className="grid gap-[18px]"
          onSubmit={(e) => {
            e.preventDefault();
            const work = onSubmit();
            if (!work) return;
            setBusy(true);
            work.catch((err) => {
              toast.error(translateApiError(err, t));
              setBusy(false);
            });
          }}
        >
          {children}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t.common.cancel}
            </Button>
            <Button type="submit" loading={busy}>
              {submit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function LinkEditor({ link, menu, onClose, onSaved }: { link?: NavLink; menu: NavMenu; onClose: () => void; onSaved: () => void }) {
  const { t, locale } = useLanguage();
  const [labels, setLabels] = useState(labelsOf(link));
  const [href, setHref] = useState(link?.href ?? "");
  const [icon, setIcon] = useState(link?.icon ?? "");
  const [visibility, setVisibility] = useState<NavVisibility>(link?.visibility ?? "always");
  const [tried, setTried] = useState(false);
  // Without a wording that comes with the site, the link would show its own address.
  const nameless = !link?.translation_key && !Object.keys(written(labels)).length;

  return (
    <NavForm
      title={link ? t.admin.editName.replace("{name}", navLabel(link, locale, t)) : t.admin.newLink}
      lead={link?.translation_key ? t.admin.emptyMeansUsual : undefined}
      submit={link ? t.common.save : t.admin.addLink}
      onClose={onClose}
      onSubmit={() => {
        setTried(true);
        if (nameless || !href.trim()) return;
        const payload = {
          label: written(labels),
          href: href.trim(),
          visibility,
          ...(menu.location === "navbar" && { icon: icon || null }),
        };
        return (link ? updateLink(link.id, payload) : createLink(menu.id, payload)).then(onSaved);
      }}
    >
      <div className="grid gap-[7px]">
        <LabelFields item={link} labels={labels} onChange={setLabels} />
        <FieldError>{tried && nameless ? t.admin.oneLanguage : null}</FieldError>
      </div>
      <FormField
        label={t.admin.address}
        htmlFor="link-href"
        hint={t.admin.addressHint}
        error={tried && !href.trim() ? t.admin.addressNeeded : undefined}
      >
        <Input id="link-href" maxLength={500} placeholder="/listings" value={href} onChange={(e) => setHref(e.target.value)} />
      </FormField>
      <FormField label={t.admin.whoSees} htmlFor="link-who">
        <NativeSelect id="link-who" value={visibility} onChange={(e) => setVisibility(e.target.value as NavVisibility)}>
          {VISIBILITIES.map((key) => (
            <option key={key} value={key}>
              {t.navVisibility[key]}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      {menu.location === "navbar" && (
        <FieldGroup label={t.admin.icon} hint={t.admin.iconHint}>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(NAV_ICONS) as NavIconName[]).map((name) => {
              const Icon = NAV_ICONS[name];
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={icon === name}
                  // The names of the icon set itself, there are no better ones.
                  aria-label={name}
                  onClick={() => setIcon(icon === name ? "" : name)}
                  className="grid size-11 place-items-center rounded-md shadow-[inset_0_0_0_1.5px_var(--line)] transition-shadow hover:shadow-[inset_0_0_0_1.5px_var(--ctl)] aria-pressed:bg-ink aria-pressed:text-page"
                >
                  <Icon className="size-5" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </FieldGroup>
      )}
    </NavForm>
  );
}

export function ColumnEditor({ menu, onClose, onSaved }: { menu?: NavMenu; onClose: () => void; onSaved: () => void }) {
  const { t, locale } = useLanguage();
  const [labels, setLabels] = useState(labelsOf(menu));
  const [tried, setTried] = useState(false);
  const nameless = !menu?.translation_key && !Object.keys(written(labels)).length;
  return (
    <NavForm
      title={menu ? t.admin.editName.replace("{name}", navLabel(menu, locale, t)) : t.admin.newColumn}
      lead={menu?.translation_key ? t.admin.emptyMeansUsual : menu ? undefined : t.admin.newColumnLead}
      submit={menu ? t.common.save : t.admin.addColumn}
      onClose={onClose}
      onSubmit={() => {
        setTried(true);
        if (nameless) return;
        const label = written(labels);
        return (menu ? updateMenu(menu.id, { label }) : createMenu("footer", label)).then(onSaved);
      }}
    >
      <div className="grid gap-[7px]">
        <LabelFields item={menu} labels={labels} onChange={setLabels} />
        <FieldError>{tried && nameless ? t.admin.oneLanguage : null}</FieldError>
      </div>
    </NavForm>
  );
}
