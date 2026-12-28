"use client";

import { BadgeCheck, LoaderCircle, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

import { AuthDone } from "@/components/auth/AuthDone";
import { EmailForm } from "@/components/auth/forms/EmailForm";
import { Button, ButtonLink } from "@/components/ui/button";
import { FieldError } from "@/components/ui/FormField";
import { OtpInput } from "@/components/ui/OtpInput";
import { useLanguage } from "@/context/LanguageContext";
import { resendOtp, verifyEmail } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/client";
import { translateApiError } from "@/lib/i18n/errors";
import { withNext } from "@/lib/next";

/** The server sends one code a minute. */
const WAIT = 60;

export function VerifyForm({ email: known, next }: { email: string; next: string }) {
  const { t, fmt } = useLanguage();
  const [email, setEmail] = useState(known);
  const [code, setCode] = useState("");
  const [state, setState] = useState<"asking" | "checking" | "done">("asking");
  const [wrong, setWrong] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [left, setLeft] = useState(WAIT);

  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  const send = async (to: string) => {
    await resendOtp(to);
    setEmail(to);
    setCode("");
    setLeft(WAIT);
  };

  const check = async (value: string) => {
    if (state === "checking") return;
    setState("checking");
    setWrong(null);
    setSent(false);
    try {
      await verifyEmail(email, value);
      setState("done");
    } catch (error) {
      setWrong(error instanceof ApiError && error.status === 400 ? t.auth.codeWrong : translateApiError(error, t));
      // The next try starts with empty boxes.
      setCode("");
      setState("asking");
    }
  };

  if (state === "done")
    return (
      <AuthDone
        icon={BadgeCheck}
        title={t.auth.verifiedTitle}
        action={
          <ButtonLink size="lg" href={withNext("/login", next)}>
            {t.auth.login}
          </ButtonLink>
        }
      >
        {t.auth.verifiedBody}
      </AuthDone>
    );

  if (!email)
    return (
      <>
        <h1 className="t-h1">{t.auth.verifyTitle}</h1>
        <p className="t-lead mt-2.5 mb-7">{t.auth.verifyWhich}</p>
        <EmailForm action={t.auth.codeAgain} send={send} />
      </>
    );

  const [before, after] = t.auth.verifyBody.split("{email}");
  const time = `${fmt.plainNumber(Math.floor(left / 60))}:${left % 60 < 10 ? fmt.plainNumber(0) : ""}${fmt.plainNumber(left % 60)}`;
  return (
    <>
      <h1 className="t-h1">{t.auth.verifyTitle}</h1>
      <p className="t-lead mt-2.5 mb-7 break-words">
        {before}
        <b className="font-semibold text-ink">{email}</b>
        {after}
      </p>
      <p className="mb-2.5 font-semibold" aria-hidden="true">
        {t.auth.code}
      </p>
      {/* A new key puts the cursor back into the first box after a wrong code. */}
      <OtpInput
        key={wrong ?? ""}
        value={code}
        onChange={setCode}
        onComplete={check}
        disabled={state === "checking"}
        invalid={!!wrong}
      />
      <div className="min-h-[46px] pt-3.5" role="status">
        {state === "checking" && (
          <p className="flex items-center gap-2">
            <LoaderCircle className="size-[21px] animate-turn" aria-hidden="true" />
            {t.auth.codeChecking}
          </p>
        )}
        {sent && <p className="font-medium text-leaf">{t.auth.codeSent}</p>}
        <FieldError>{wrong}</FieldError>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
        {left > 0 ? (
          <span className="t-num inline-flex min-h-11 items-center text-ink2">{t.auth.codeWait.replace("{time}", time)}</span>
        ) : (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setWrong(null);
              send(email)
                .then(() => setSent(true))
                .catch((error) => setWrong(translateApiError(error, t)));
            }}
          >
            <RefreshCw className="size-[18px]" aria-hidden="true" />
            {t.auth.codeAgain}
          </Button>
        )}
        <ButtonLink size="sm" variant="ghost" href={withNext("/signup", next)}>
          {t.auth.otherEmail}
        </ButtonLink>
      </div>
    </>
  );
}
