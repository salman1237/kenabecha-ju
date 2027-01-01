"use client";

import { Copy, ShieldCheck, ShieldOff } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { CodeForm } from "@/components/admin/SecondStepGate";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageTitle } from "@/components/ui/page-title";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { Status } from "@/components/ui/status";
import { useLanguage } from "@/context/LanguageContext";
import { confirmSecondStep, getSecondStep, startSecondStep, switchSecondStepOff } from "@/lib/api/secondStep";
import { translateApiError } from "@/lib/i18n/errors";
import type { SecondStep, SecondStepStart } from "@/types/api";

/** Dark on white in both themes: a phone cannot read it the other way round. */
function Picture({ rows, label }: { rows: string[]; label: string }) {
  const size = rows.length + 8;
  const dark = rows.flatMap((row, y) => [...row].flatMap((cell, x) => (cell === "1" ? [`M${x + 4} ${y + 4}h1v1h-1z`] : [])));
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} className="size-[232px] rounded-xl" shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#fff" />
      <path d={dark.join("")} fill="#000" />
    </svg>
  );
}

/** A staff member's own second step: on, off, and the spare codes. */
export function SecurityAdmin() {
  const { t, fmt } = useLanguage();
  const words = t.admin.second;
  const [step, setStep] = useState<SecondStep | null>(null);
  const [failed, setFailed] = useState(false);
  const [starting, setStarting] = useState<SecondStepStart | null>(null);
  const [spare, setSpare] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    let here = true;
    getSecondStep().then(
      (next) => {
        if (!here) return;
        setStep(next);
        setFailed(false);
      },
      () => here && setFailed(true),
    );
    return () => {
      here = false;
    };
  }, []);
  useEffect(load, [load]);

  const start = async () => {
    setBusy(true);
    try {
      setStarting(await startSecondStep());
    } catch (err) {
      toast.error(translateApiError(err, t));
    } finally {
      setBusy(false);
    }
  };
  const copy = (text: string) => navigator.clipboard.writeText(text).then(() => toast.success(words.copied), () => {});

  return (
    <>
      <PageTitle
        lead={words.lead}
        action={
          step && (
            <Status tone={step.on ? "ok" : "off"} icon={step.on ? ShieldCheck : ShieldOff}>
              {step.on ? t.admin.on : t.admin.off}
            </Status>
          )
        }
      >
        {words.title}
      </PageTitle>
      {failed ? (
        <ErrorState onRetry={load} />
      ) : !step ? (
        <Skeleton className="h-64 rounded-3xl" aria-busy="true" aria-label={t.common.loading} />
      ) : spare ? (
        <Panel aria-labelledby="spare">
          <h2 id="spare" className="t-h3">
            {words.spareTitle}
          </h2>
          <p className="mt-1.5 max-w-[65ch] text-ink2">{words.spareBody}</p>
          <ul className="t-num my-5 grid max-w-md grid-cols-2 gap-2 text-lg font-semibold">
            {spare.map((code) => (
              <li key={code} className="rounded-lg bg-page px-4 py-2.5">
                {code}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => copy(spare.join("\n"))}>
              <Copy aria-hidden="true" />
              {words.copy}
            </Button>
            <Button
              onClick={() => {
                setSpare(null);
                load();
              }}
            >
              {words.kept}
            </Button>
          </div>
        </Panel>
      ) : step.on ? (
        <Panel aria-labelledby="off">
          <p>
            {step.since && words.onSince.replace("{date}", fmt.date(step.since))} {fmt.count(step.spare_left, words.spareLeft)}
          </p>
          <h2 id="off" className="t-h3 mt-6">
            {words.switchOff}
          </h2>
          <p className="mt-1.5 mb-5 max-w-[65ch] text-ink2">{words.offBody}</p>
          <CodeForm
            action={words.switchOff}
            onCode={async (code) => {
              await switchSecondStepOff(code);
              toast.success(words.isOff);
              load();
            }}
          />
        </Panel>
      ) : starting ? (
        <Panel aria-labelledby="scan">
          <h2 id="scan" className="t-h3">
            {words.scan}
          </h2>
          <p className="mt-1.5 max-w-[65ch] text-ink2">{words.scanBody}</p>
          <div className="my-6 flex flex-wrap items-center gap-6">
            <Picture rows={starting.picture} label={words.scan} />
            <div className="min-w-0 flex-[1_1_260px]">
              <p className="text-ink2">{words.byHand}</p>
              <p className="mt-1 font-semibold break-all">{starting.secret.match(/.{1,4}/g)?.join(" ")}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => copy(starting.secret)}>
                <Copy aria-hidden="true" />
                {words.copy}
              </Button>
            </div>
          </div>
          <h3 className="t-h4 mb-3">{words.thenCode}</h3>
          <CodeForm
            action={words.switchOn}
            onCode={async (code) => {
              setSpare((await confirmSecondStep(code)).spare_codes);
              setStarting(null);
            }}
          />
        </Panel>
      ) : (
        <Panel>
          <p className="max-w-[65ch]">{words.why}</p>
          <Button className="mt-5" loading={busy} onClick={start}>
            {!busy && <ShieldCheck aria-hidden="true" />}
            {words.setUp}
          </Button>
        </Panel>
      )}
    </>
  );
}
