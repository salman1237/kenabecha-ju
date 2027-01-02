"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Agree } from "@/components/auth/Agree";
import { AuthAlert } from "@/components/auth/AuthAlert";
import { GoogleSignIn } from "@/components/auth/GoogleSignInButton";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import { textLinkClass } from "@/components/ui/more-link";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useFieldError } from "@/hooks/useFieldError";
import { login } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/client";
import { translateApiError } from "@/lib/i18n/errors";
import { withNext } from "@/lib/next";
import { cn } from "@/lib/utils";
import { type LoginFormValues, loginSchema } from "@/lib/validation/auth";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const { t } = useLanguage();
  const { setUser } = useAuth();
  const say = useFieldError();
  const [refused, setRefused] = useState<React.ReactNode>(null);
  const [unverified, setUnverified] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isSubmitSuccessful },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async ({ email, password }: LoginFormValues) => {
    setRefused(null);
    setUnverified(null);
    try {
      setUser(await login(email, password));
      router.push(next);
    } catch (error) {
      const code = error instanceof ApiError ? error.code : undefined;
      if (code === "email_not_verified") setUnverified(email);
      setRefused(code === "invalid_credentials" ? t.auth.wrongLogin : translateApiError(error, t));
    }
  };
  const busy = isSubmitting || (isSubmitSuccessful && !refused);
  const lineLink = cn(textLinkClass, "inline-flex min-h-11 items-center");

  return (
    <>
      <h1 className="t-h1 mb-7">{t.auth.loginTitle}</h1>
      <GoogleSignIn next={next} onError={setRefused} divider={t.auth.or} hint={t.auth.juEmailHint} below={<Agree className="mt-3 text-center text-sm" />} />
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="grid gap-[18px]">
        <AuthAlert
          action={
            unverified && (
              <Link href={withNext(`/verify-email?email=${encodeURIComponent(unverified)}`, next)} className={lineLink}>
                {t.auth.enterCode}
              </Link>
            )
          }
        >
          {refused}
        </AuthAlert>
        <FormField label={t.auth.email} htmlFor="email" error={say(errors.email)}>
          <Input id="email" type="email" autoComplete="email" placeholder="you@juniv.edu" {...register("email")} />
        </FormField>
        <FormField
          label={t.auth.password}
          htmlFor="password"
          error={say(errors.password)}
          aside={
            <Link href="/forgot-password" className={cn(lineLink, "-my-2.5 text-base")}>
              {t.auth.forgotPassword}
            </Link>
          }
        >
          <PasswordInput id="password" autoComplete="current-password" {...register("password")} />
        </FormField>
        <Button type="submit" size="lg" loading={busy} loadingText={t.auth.loggingIn}>
          {t.auth.login}
        </Button>
      </form>
      <p className="mt-[26px] text-center">
        {t.auth.noAccount}{" "}
        <Link href={withNext("/signup", next)} className={lineLink}>
          {t.auth.createAccount}
        </Link>
      </p>
    </>
  );
}
