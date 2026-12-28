"use client";

import { ExternalLink, Minus, Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { OrderRow } from "@/components/admin/OrderRow";
import { SECTION_REGISTRY, type SectionField } from "@/components/home/sections/registry";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ErrorState } from "@/components/ui/ErrorState";
import { FieldGroup, FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import { PageTitle } from "@/components/ui/page-title";
import { Panel } from "@/components/ui/panel";
import { Segmented } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { SortableList } from "@/components/ui/sortable-list";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/context/LanguageContext";
import { createSection, deleteSection, listAdminSections, reorderSections, updateSection } from "@/lib/api/sections";
import { LOCALES, type Locale } from "@/lib/i18n/config";
import { translateApiError } from "@/lib/i18n/errors";
import { sectionDefaults, sectionNumber } from "@/lib/sectionCopy";
import { cn } from "@/lib/utils";
import { bn } from "@/messages/bn";
import { en } from "@/messages/en";
import type { PageSection, SectionType } from "@/types/api";

const MESSAGES = { en, bn };
const MOST = 24;
const isLong = (field: SectionField) => field === "subtitle" || field.toLowerCase().endsWith("body");

/** `{ title: { en: "…", bn: "…" }, limit: 8 }`, as the server keeps it. */
type Settings = Record<string, unknown>;

function textOf(settings: Settings, field: string, locale: Locale): string {
  const value = settings[field];
  const text = value && typeof value === "object" ? (value as Record<string, unknown>)[locale] : undefined;
  return typeof text === "string" ? text : "";
}

function Editor({
  section,
  draft,
  onDraft,
  onSaved,
  onRemoved,
}: {
  section: PageSection;
  /** What was typed and not saved yet. */
  draft?: Settings;
  onDraft: (settings: Settings) => void;
  onSaved: (section: PageSection) => void;
  onRemoved: () => void;
}) {
  const { t, fmt, locale: mine } = useLanguage();
  const [locale, setLocale] = useState<Locale>(mine);
  const [busy, setBusy] = useState(false);
  const { fields, limit: usual } = SECTION_REGISTRY[section.section_type];
  const settings = draft ?? section.settings;
  const defaults = sectionDefaults(section.section_type, MESSAGES[locale]);
  const limit = sectionNumber({ ...section, settings }, "limit", usual ?? 0);
  const words = (field: string) => textOf(settings, field, locale) || defaults[field];
  const { label } = t.homeParts[section.section_type];

  const write = (field: string, text: string) =>
    onDraft({
      ...settings,
      [field]: { ...Object.fromEntries(LOCALES.map((l) => [l, textOf(settings, field, l)])), [locale]: text },
    });

  const save = async () => {
    setBusy(true);
    try {
      // An empty field means the wording that comes with the site. The server knows that as a missing one.
      const clean: Settings = { ...settings };
      for (const field of fields) {
        const texts = LOCALES.map((l) => [l, textOf(settings, field, l).trim()]).filter(([, text]) => text);
        if (texts.length) clean[field] = Object.fromEntries(texts);
        else delete clean[field];
      }
      onSaved(await updateSection(section.id, { settings: clean }));
      toast.success(t.admin.landingSaved);
    } catch (err) {
      toast.error(translateApiError(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel aria-labelledby="section">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="section" className="t-h3">
          {label}
        </h2>
        {fields.length > 0 && (
          <Segmented
            label={t.admin.language}
            value={locale}
            onChange={setLocale}
            options={[
              { value: "en", label: "English" },
              { value: "bn", label: "বাংলা" },
            ]}
          />
        )}
      </div>
      <p className="mt-1.5 text-ink2">{t.homeParts[section.section_type].hint}</p>

      {fields.length > 0 && (
        <div className="mt-5 grid gap-4">
          {fields.map((field) => {
            const id = `${field}-${locale}`;
            const step = field.match(/^step(\d)/)?.[1];
            const name = step
              ? t.homeFields[field.endsWith("Title") ? "stepTitle" : "stepBody"].replace("{n}", fmt.number(Number(step)))
              : t.homeFields[field as keyof typeof t.homeFields];
            const input = {
              id,
              lang: locale,
              value: textOf(settings, field, locale),
              placeholder: defaults[field],
              onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => write(field, e.target.value),
            };
            return (
              <FormField key={id} label={name} htmlFor={id}>
                {isLong(field) ? <Textarea rows={2} {...input} /> : <Input {...input} />}
              </FormField>
            );
          })}
          <p className="text-sm text-ink2">{t.admin.emptyMeansUsual}</p>
          {usual && (
            <FieldGroup label={t.admin.howMany} hint={t.admin.howManyHint}>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="edge"
                  size="icon"
                  aria-label={t.admin.fewer}
                  disabled={limit <= 1}
                  onClick={() => onDraft({ ...settings, limit: limit - 1 })}
                >
                  <Minus aria-hidden="true" />
                </Button>
                <b className="t-num min-w-11 pt-1 text-center text-[1.375rem]" role="status">
                  {fmt.number(limit)}
                </b>
                <Button
                  variant="edge"
                  size="icon"
                  aria-label={t.admin.more}
                  disabled={limit >= MOST}
                  onClick={() => onDraft({ ...settings, limit: limit + 1 })}
                >
                  <Plus aria-hidden="true" />
                </Button>
              </div>
            </FieldGroup>
          )}
        </div>
      )}

      {fields.length > 0 && (
        <>
          <h3 className="t-h4 mt-6 mb-2.5">{t.admin.preview}</h3>
          <div lang={locale} className="overflow-hidden rounded-[18px] border border-line bg-page p-5">
            <p className="t-h2 wrap-break-word">{words("title")}</p>
            {(words("subtitle") || words("body")) && (
              <p className="mt-1 wrap-break-word text-ink2">{words("subtitle") || words("body")}</p>
            )}
            {usual && (
              <div className="mt-4 grid grid-cols-6 gap-2 sm:grid-cols-8" aria-hidden="true">
                {Array.from({ length: limit }, (_, i) => (
                  <span key={i} className="aspect-square animate-popin rounded-[10px] bg-sunk" />
                ))}
              </div>
            )}
          </div>
        </>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-2.5">
        {fields.length > 0 && (
          <Button loading={busy} disabled={!draft} onClick={save}>
            {t.common.save}
          </Button>
        )}
        <ButtonLink variant="ghost" href="/" target="_blank">
          <ExternalLink aria-hidden="true" />
          {t.admin.openPage}
        </ButtonLink>
        <ConfirmButton
          variant="ghost"
          className="text-brick md:ml-auto"
          title={t.admin.removeQuestion.replace("{title}", label)}
          body={t.admin.removeSectionBody}
          action={t.admin.remove}
          onConfirm={async () => {
            await deleteSection(section.id);
            onRemoved();
          }}
        >
          {t.admin.remove}
        </ConfirmButton>
      </div>
    </Panel>
  );
}

export function LandingAdmin() {
  const { t, fmt } = useLanguage();
  const [sections, setSections] = useState<PageSection[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Settings>>({});
  const panel = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    listAdminSections().then(
      (rows) => {
        setSections(rows);
        setFailed(false);
      },
      () => setFailed(true),
    );
  }, []);
  useEffect(load, [load]);

  const put = (next: PageSection) => setSections((rows) => rows && rows.map((s) => (s.id === next.id ? next : s)));

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch (err) {
      toast.error(translateApiError(err, t));
      load();
    } finally {
      setBusy(false);
    }
  };
  const order = (ids: string[]) =>
    run(async () => {
      setSections((rows) => rows && ids.map((id) => rows.find((s) => s.id === id)!));
      setSections(await reorderSections(ids));
    });
  const add = (type: SectionType) =>
    run(async () => {
      const section = await createSection(type);
      setSections(await listAdminSections());
      setOpen(section.id);
      toast.success(t.admin.sectionAdded);
    });

  // A newer server may know a section that this site cannot show.
  const known = sections?.filter((s) => s.section_type in SECTION_REGISTRY);
  const current = known?.find((s) => s.id === open) ?? known?.[0];
  const ids = sections?.map((s) => s.id) ?? [];
  return (
    <>
      <PageTitle lead={t.admin.landingLead}>{t.admin.landing}</PageTitle>
      {!known ? (
        failed ? (
          <ErrorState onRetry={load} />
        ) : (
          <div className="grid gap-2 xl:w-1/2" aria-busy="true" aria-label={t.common.loading}>
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-[62px] rounded-[18px]" />
            ))}
          </div>
        )
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-[22px] xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <div>
            <SortableList ids={ids} onReorder={order} disabled={busy} className="grid gap-2">
              {known.map((section) => {
                const part = t.homeParts[section.section_type];
                const { limit } = SECTION_REGISTRY[section.section_type];
                return (
                  <OrderRow
                    key={section.id}
                    id={section.id}
                    ids={ids}
                    name={part.label}
                    onOrder={order}
                    disabled={busy}
                    faded={!section.is_active}
                    className={cn(section.id === current?.id && "shadow-[inset_0_0_0_2.5px_var(--ink)]")}
                    actions={
                      <span className="grid h-11 w-[66px] place-items-center">
                        <Switch
                          checked={section.is_active}
                          disabled={busy}
                          aria-label={t.admin.show.replace("{name}", part.label)}
                          onCheckedChange={(on) =>
                            run(async () => put(await updateSection(section.id, { is_active: on })))
                          }
                        />
                      </span>
                    }
                  >
                    <button
                      type="button"
                      aria-current={section.id === current?.id}
                      className="min-h-11 w-full text-left"
                      onClick={() => {
                        setOpen(section.id);
                        // Side by side from xl. Below that the panel stands under the list.
                        if (!window.matchMedia("(min-width: 1241px)").matches)
                          requestAnimationFrame(() => panel.current?.scrollIntoView({ behavior: "smooth" }));
                      }}
                    >
                      <b className="block leading-snug font-semibold">{part.label}</b>
                      <span className="block text-sm text-ink2">
                        {drafts[section.id]
                          ? t.admin.notSaved
                          : !section.is_active
                            ? t.admin.hidden
                            : limit
                              ? t.admin.shows.replace("{n}", fmt.number(sectionNumber(section, "limit", limit)))
                              : part.hint}
                      </span>
                    </button>
                  </OrderRow>
                );
              })}
            </SortableList>
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" className="mt-3.5" disabled={busy} />}>
                <Plus aria-hidden="true" />
                {t.admin.addSection}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="max-h-[60vh] overflow-y-auto">
                {(Object.keys(SECTION_REGISTRY) as SectionType[]).map((type) => (
                  <DropdownMenuItem key={type} onClick={() => add(type)}>
                    <span>
                      <span className="block">{t.homeParts[type].label}</span>
                      <span className="block text-sm font-normal text-ink2">{t.homeParts[type].hint}</span>
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          {current && (
            <div ref={panel} className="scroll-mt-32 xl:sticky xl:top-5">
              <Editor
                key={current.id}
                section={current}
                draft={drafts[current.id]}
                onDraft={(settings) => setDrafts((all) => ({ ...all, [current.id]: settings }))}
                onSaved={(next) => {
                  put(next);
                  setDrafts((all) => Object.fromEntries(Object.entries(all).filter(([id]) => id !== next.id)));
                }}
                onRemoved={() => setSections((rows) => rows && rows.filter((s) => s.id !== current.id))}
              />
            </div>
          )}
        </div>
      )}
    </>
  );
}
