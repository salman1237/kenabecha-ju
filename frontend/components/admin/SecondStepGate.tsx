"use client";

import { ShieldCheck } from "lucide-react";
import { useState } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { FieldError, FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import { OtpInput } from "@/components/ui/OtpInput";
import { Panel } from "@/components/ui/panel";
import { useLanguage } from "@/context/LanguageContext";
import { translateApiError } from "@/lib/i18n/errors";

/** Six digits from the phone, or a spare code. Used to open the panel and to switch the step off. */
export function CodeForm({ action, onCode }: { action: string; onCode: (code: string) => Promise<unknown> }) {
  const { t } = useLanguage();
  const words = t.admin.second;
  const [code, setCode] = useState("");
  const [spare, setSpare] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (value: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await onCode(value.trim());
    } catch (err) {
      setError(translateApiError(err, t));
      setCode("");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      className="grid justify-items-start gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.trim().length >= 6) send(code);
      }}
    >
      {spare ? (
        <FormField label={words.spareCode} htmlFor="spare-code" error={error ?? undefined} className="w-full max-w-xs">
          <Input id="spare-code" autoComplete="off" autoFocus value={code} onChange={(e) => setCode(e.target.value)} />
        </FormField>
      ) : (
        <div className="w-full max-w-sm">
          <OtpInput value={code} onChange={setCode} onComplete={send} disabled={busy} invalid={!!error} />
          <FieldError>{error ?? undefined}</FieldError>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy} disabled={code.trim().length < 6}>
          {action}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setSpare(!spare);
            setCode("");
            setError(null);
          }}
        >
          {spare ? words.usePhone : words.useSpare}
        </Button>
      </div>
    </form>
  );
}

/** In place of the admin panel, until the code from the phone was right on this device. */
export function SecondStepGate({ onCode }: { onCode: (code: string) => Promise<unknown> }) {
  const { t } = useLanguage();
  const words = t.admin.second;
  return (
    <div className="wrap grid min-h-dvh max-w-2xl place-items-center py-10">
      <Panel className="w-full">
        <ShieldCheck className="size-10 text-leaf" aria-hidden="true" />
        <h1 className="t-h2 mt-3">{words.gate}</h1>
        <p className="mt-1.5 mb-6 text-ink2">{words.gateBody}</p>
        <CodeForm action={words.open} onCode={onCode} />
        <p className="mt-6 text-sm text-ink2">{words.lost}</p>
        <ButtonLink variant="outline" size="sm" href="/" className="mt-3">
          {t.admin.backToSite}
        </ButtonLink>
      </Panel>
    </div>
  );
}
