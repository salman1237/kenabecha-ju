"use client";

import { CircleAlert, Info, Sparkles, TriangleAlert, X, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button, ButtonLink } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Choice } from "@/components/ui/checkbox";
import { ErrorState } from "@/components/ui/ErrorState";
import { FieldError, FieldGroup, FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import { PageTitle } from "@/components/ui/page-title";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/context/LanguageContext";
import { getAnnouncement, getAssistantSettings, setAnnouncement, setAssistantSettings } from "@/lib/api/dashboard-admin";
import { translateApiError } from "@/lib/i18n/errors";
import { cn } from "@/lib/utils";
import type { AdminAnnouncement, AnnouncementVariant, AssistantSettings } from "@/types/api";

const PROMPT = 4000;
const KINDS: Record<AnnouncementVariant, { icon: LucideIcon; look: string }> = {
  info: { icon: Info, look: "bg-sky-soft text-sky" },
  warning: { icon: TriangleAlert, look: "bg-pollen-soft text-star" },
  critical: { icon: CircleAlert, look: "bg-brick-soft text-brick" },
};

/** An `<input type="datetime-local">` speaks local time without a zone. */
function toLocal(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
const toIso = (local: string) => (local ? new Date(local).toISOString() : null);

function OnOff({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  const { t } = useLanguage();
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold">
      <Switch checked={on} onCheckedChange={onChange} aria-label={label} />
      {on ? t.admin.on : t.admin.off}
    </label>
  );
}

function Banner({ saved }: { saved: AdminAnnouncement }) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const text = (key: string) => {
    const value = saved.message?.[key];
    return typeof value === "string" ? value : "";
  };
  const [on, setOn] = useState(saved.is_active);
  const [en, setEn] = useState(text("en"));
  const [bn, setBn] = useState(text("bn"));
  const [kind, setKind] = useState(saved.variant);
  const [closes, setCloses] = useState(saved.dismissible);
  const [from, setFrom] = useState(toLocal(saved.starts_at));
  const [until, setUntil] = useState(toLocal(saved.ends_at));
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);

  const { icon: Icon, look } = KINDS[kind] ?? KINDS.info;
  const empty = on && !en.trim() && !bn.trim();
  const backwards = !!from && !!until && until <= from;

  const save = async () => {
    setTried(true);
    if (empty || backwards) return;
    setBusy(true);
    try {
      const next = await setAnnouncement({
        // A language without words of its own shows the other one.
        message: Object.fromEntries([["en", en.trim()], ["bn", bn.trim()]].filter(([, words]) => words)),
        variant: kind,
        is_active: on,
        dismissible: closes,
        starts_at: toIso(from),
        ends_at: toIso(until),
      });
      // The header of the site is loaded once and kept.
      router.refresh();
      toast.success(next.is_active ? t.admin.bannerOn : t.admin.bannerOff);
    } catch (err) {
      toast.error(translateApiError(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel aria-labelledby="banner">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="banner" className="t-h2">
          {t.admin.banner}
        </h2>
        <OnOff label={t.admin.banner} on={on} onChange={setOn} />
      </div>
      <p className="mt-5 mb-2.5 font-semibold">{t.admin.preview}</p>
      <div className={cn("flex items-center gap-3 rounded-2xl px-4 pt-3 pb-2.5 transition-opacity", look, !on && "opacity-50")}>
        <Icon className="size-[22px] shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1 wrap-break-word text-ink">
          {(locale === "bn" ? bn || en : en || bn) || t.admin.noWords}
        </span>
        {closes && <X className="size-5 shrink-0 text-ink" aria-hidden="true" />}
      </div>
      <div className="mt-[26px] grid gap-x-6 gap-y-[18px] md:grid-cols-2">
        <FormField label={t.admin.inEnglish} htmlFor="banner-en">
          <Textarea id="banner-en" rows={2} value={en} onChange={(e) => setEn(e.target.value)} />
        </FormField>
        <FormField label={t.admin.inBangla} htmlFor="banner-bn" hint={t.admin.bannerHint}>
          <Textarea id="banner-bn" lang="bn" rows={2} value={bn} onChange={(e) => setBn(e.target.value)} />
        </FormField>
        <FieldGroup label={t.admin.kind}>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(KINDS) as AnnouncementVariant[]).map((key) => {
              const KindIcon = KINDS[key].icon;
              return (
                <Chip key={key} pressed={kind === key} onClick={() => setKind(key)}>
                  <KindIcon aria-hidden="true" />
                  {t.bannerKinds[key]}
                </Chip>
              );
            })}
          </div>
        </FieldGroup>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label={t.admin.from} htmlFor="banner-from" optional>
            <Input id="banner-from" type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} />
          </FormField>
          <FormField
            label={t.admin.untilLabel}
            htmlFor="banner-until"
            optional
            error={tried && backwards ? t.admin.untilWrong : undefined}
          >
            <Input id="banner-until" type="datetime-local" value={until} onChange={(e) => setUntil(e.target.value)} />
          </FormField>
        </div>
      </div>
      <Choice className="mt-4 w-auto" checked={closes} onChange={(e) => setCloses(e.target.checked)}>
        {t.admin.canClose}
      </Choice>
      <FieldError>{tried && empty ? t.admin.bannerEmpty : null}</FieldError>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button loading={busy} onClick={save}>
          {t.admin.saveBanner}
        </Button>
        <p className="flex-1 text-sm text-ink2">{t.admin.bannerAgain}</p>
      </div>
    </Panel>
  );
}

function Assistant({ saved }: { saved: AssistantSettings }) {
  const { t, fmt } = useLanguage();
  const [on, setOn] = useState(saved.enabled);
  const [prompt, setPrompt] = useState(saved.system_prompt);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const next = await setAssistantSettings({ enabled: on, system_prompt: prompt });
      toast.success(next.enabled ? t.admin.assistantOn : t.admin.assistantOff);
    } catch (err) {
      toast.error(translateApiError(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel aria-labelledby="assistant">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="assistant" className="t-h2">
          {t.assistant.title}
        </h2>
        <OnOff label={t.assistant.title} on={on} onChange={setOn} />
      </div>
      <FormField
        label={t.admin.howToAnswer}
        htmlFor="prompt"
        hint={fmt.count(PROMPT - prompt.length, t.settings.lettersLeft)}
        className="mt-[18px]"
      >
        <Textarea id="prompt" rows={7} maxLength={PROMPT} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
      </FormField>
      <p className="mt-2.5 max-w-[70ch] text-ink2">{t.admin.assistantHint}</p>
      <div className="mt-[18px] flex flex-wrap gap-2.5">
        <Button loading={busy} onClick={save}>
          {t.common.save}
        </Button>
        <ButtonLink variant="ghost" href="/">
          <Sparkles aria-hidden="true" />
          {t.admin.tryIt}
        </ButtonLink>
      </div>
    </Panel>
  );
}

export function SiteAdmin() {
  const { t } = useLanguage();
  const [data, setData] = useState<{ banner: AdminAnnouncement; assistant: AssistantSettings } | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    Promise.all([getAnnouncement(), getAssistantSettings()]).then(
      ([banner, assistant]) => {
        setData({ banner, assistant });
        setFailed(false);
      },
      () => setFailed(true),
    );
  }, []);
  useEffect(load, [load]);

  return (
    <>
      <PageTitle>{t.admin.site}</PageTitle>
      {data ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
          <Banner saved={data.banner} />
          <Assistant saved={data.assistant} />
        </div>
      ) : failed ? (
        <ErrorState onRetry={load} />
      ) : (
        <div className="grid gap-5" aria-busy="true" aria-label={t.common.loading}>
          <Skeleton className="h-96 rounded-3xl" />
          <Skeleton className="h-72 rounded-3xl" />
        </div>
      )}
    </>
  );
}
