"use client";

import { ArrowLeft, Mail } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { AuthDone } from "@/components/auth/AuthDone";
import { EmailForm } from "@/components/auth/forms/EmailForm";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/context/LanguageContext";
import { forgotPassword } from "@/lib/api/auth";

export function ForgotForm() {
  const { t } = useLanguage();
  const [sent, setSent] = useState<string | null>(null);
  return (
    <>
      {sent ? (
        <AuthDone
          icon={Mail}
          tone="bg-sky-soft text-sky"
          title={t.auth.verifyTitle}
          action={
            <Button variant="outline" onClick={() => setSent(null)}>
              {t.auth.otherEmail}
            </Button>
          }
        >
          {t.auth.resetSent.replace("{email}", sent)}
        </AuthDone>
      ) : (
        <>
          <h1 className="t-h1">{t.auth.resetTitle}</h1>
          <p className="t-lead mt-2.5 mb-7">{t.auth.resetSubtitle}</p>
          <EmailForm action={t.auth.sendResetLink} send={(email) => forgotPassword(email).then(() => setSent(email))} />
        </>
      )}
      <p className="mt-[26px]">
        <Link href="/login" className="inline-flex min-h-11 items-center gap-1.5 font-semibold">
          <ArrowLeft className="size-[19px]" aria-hidden="true" />
          {t.auth.backToLogin}
        </Link>
      </p>
    </>
  );
}
