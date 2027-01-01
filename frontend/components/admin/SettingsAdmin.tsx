"use client";

import { Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/input";
import { PageTitle } from "@/components/ui/page-title";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/context/LanguageContext";
import { changeSetting, getAdminSettings } from "@/lib/api/admin";
import { translateApiError } from "@/lib/i18n/errors";
import type { AdminSetting, AdminSettings } from "@/types/api";
import type { Translations } from "@/messages/en";

type Value = AdminSetting["value"];
type Known = keyof Translations["admin"]["settings"]["names"];

/** In the order of the page. A setting that this page does not know yet stands at the end with its plain name. */
const GROUPS: [keyof Translations["admin"]["settings"]["groups"], Known[]][] = [
  ["selling", ["listing_photos", "featured_days", "answer_hours"]],
  ["checking", ["watched_words"]],
  ["reminding", ["remind_details", "remind_details_days", "remind_answer"]],
  ["announcing", ["announce_shops", "shop_wait_minutes", "announce_posts", "day_begins", "day_ends", "broadcasts_a_day"]],
];

function Row({ setting, onSave }: { setting: AdminSetting; onSave: (key: string, value: Value) => Promise<boolean> }) {
  const { t, fmt } = useLanguage();
  const words = t.admin.settings;
  const text = words.names[setting.key as Known];
  const [typed, setTyped] = useState(String(setting.value));
  const [busy, setBusy] = useState(false);
  const { value, low, high } = setting;
  const id = `setting-${setting.key}`;

  const save = async (next: Value) => {
    setBusy(true);
    await onSave(setting.key, next);
    setBusy(false);
  };
  const number = Number(typed);
  const fits = typed.trim() !== "" && Number.isInteger(number) && number >= low && number <= high;
  const changed = typed !== String(value);

  return (
    <li className="grid gap-x-6 gap-y-3 py-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
      <div className="min-w-0">
        <label htmlFor={id} className="font-semibold">
          {text?.title ?? setting.key}
        </label>
        <p id={`${id}-hint`} className="text-ink2">
          {text?.hint}
          {typeof value === "number" && ` ${words.range.replace("{low}", fmt.number(low)).replace("{high}", fmt.number(high))}`}
        </p>
      </div>
      {typeof value === "boolean" ? (
        <Switch id={id} checked={value} disabled={busy} onCheckedChange={save} aria-describedby={`${id}-hint`} />
      ) : (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (changed && (typeof value === "string" || fits)) save(typeof value === "string" ? typed : number);
          }}
        >
          {typeof value === "string" ? (
            <Textarea id={id} rows={3} maxLength={high} value={typed} onChange={(e) => setTyped(e.target.value)} aria-describedby={`${id}-hint`} className="md:w-[360px]" />
          ) : (
            <Input
              id={id}
              inputMode="numeric"
              value={typed}
              aria-invalid={!fits}
              aria-describedby={`${id}-hint`}
              onChange={(e) => setTyped(e.target.value)}
              className="w-[110px]"
            />
          )}
          <Button type="submit" variant="outline" loading={busy} disabled={!changed || (typeof value === "number" && !fits)}>
            {t.common.save}
          </Button>
        </form>
      )}
    </li>
  );
}

/** The numbers and switches the site works with. What is changed here works at once. */
export function SettingsAdmin() {
  const { t, fmt } = useLanguage();
  const words = t.admin.settings;
  const router = useRouter();
  const [page, setPage] = useState<AdminSettings | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    let here = true;
    getAdminSettings().then(
      (next) => {
        if (!here) return;
        setPage(next);
        setFailed(false);
      },
      () => here && setFailed(true),
    );
    return () => {
      here = false;
    };
  }, []);
  useEffect(load, [load]);

  const save = async (key: string, value: Value) => {
    try {
      setPage(await changeSetting(key, value));
      toast.success(words.saved);
      // The layout has read some of them for the other pages.
      router.refresh();
      return true;
    } catch (err) {
      toast.error(translateApiError(err, t));
      return false;
    }
  };
  const say = (value: Value) =>
    typeof value === "boolean" ? (value ? t.admin.on : t.admin.off) : typeof value === "number" ? fmt.number(value) : value || t.admin.none;

  if (!page)
    return (
      <>
        <PageTitle lead={words.lead}>{words.title}</PageTitle>
        {failed ? <ErrorState onRetry={load} /> : <Skeleton className="h-96 rounded-3xl" aria-busy="true" aria-label={t.common.loading} />}
      </>
    );
  const known = new Set<string>(GROUPS.flatMap(([, keys]) => keys));
  const rest = page.settings.filter((s) => !known.has(s.key));
  const row = (s: AdminSetting) => <Row key={`${s.key} ${s.value}`} setting={s} onSave={save} />;
  return (
    <>
      <PageTitle lead={words.lead}>{words.title}</PageTitle>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
        {GROUPS.map(([group, keys]) => (
          <Panel key={group} aria-labelledby={group}>
            <h2 id={group} className="t-h3">
              {words.groups[group]}
            </h2>
            <ul className="divide-y divide-line">{keys.flatMap((key) => page.settings.filter((s) => s.key === key)).map(row)}</ul>
          </Panel>
        ))}
        {rest.length > 0 && (
          <Panel as="div">
            <ul className="divide-y divide-line">{rest.map(row)}</ul>
          </Panel>
        )}
        <Panel aria-labelledby="settings-history">
          <h2 id="settings-history" className="t-h3">
            {words.history}
          </h2>
          {page.history.length ? (
            <ul className="mt-2 divide-y divide-line">
              {page.history.map((change, i) => {
                const now = page.settings.find((s) => s.key === change.key)?.value;
                // Only the last change of each: an older one is not what is true now.
                const last = page.history.findIndex((c) => c.key === change.key) === i && now === change.after;
                return (
                  <li key={change.id} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 py-3.5">
                    <span className="min-w-0 flex-[1_1_260px]">
                      <b className="block font-semibold">{words.names[change.key as Known]?.title ?? change.key}</b>
                      <span className="block text-sm wrap-anywhere text-ink2">
                        {say(change.before)} → {say(change.after)} · {change.by} · {fmt.dateTime(change.at)}
                      </span>
                    </span>
                    {last && (
                      <Button variant="outline" size="sm" onClick={() => save(change.key, change.before)}>
                        <Undo2 aria-hidden="true" />
                        {words.back.replace("{value}", typeof change.before === "string" ? words.before : say(change.before))}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-2 text-ink2">{words.noHistory}</p>
          )}
        </Panel>
      </div>
    </>
  );
}
