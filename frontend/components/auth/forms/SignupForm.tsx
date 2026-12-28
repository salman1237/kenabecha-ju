"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";

import { AuthAlert } from "@/components/auth/AuthAlert";
import { GoogleSignIn } from "@/components/auth/GoogleSignInButton";
import { JuFields, PhoneField } from "@/components/auth/JuFields";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import { textLinkClass } from "@/components/ui/more-link";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { PasswordStrength } from "@/components/ui/PasswordStrength";
import { Steps } from "@/components/ui/steps";
import { useLanguage } from "@/context/LanguageContext";
import { useFieldError } from "@/hooks/useFieldError";
import { signup } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/client";
import { translateApiError } from "@/lib/i18n/errors";
import { markTaken } from "@/lib/juErrors";
import { withNext } from "@/lib/next";
import { cn } from "@/lib/utils";
import { type SignupFormValues, signupSchema } from "@/lib/validation/auth";

const FIELDS: (keyof SignupFormValues)[][] = [
  ["full_name", "email", "password"],
  ["student_id", "registration_no", "department_id", "session", "hall_id"],
  ["phone"],
];

export function SignupForm({ next }: { next: string }) {
  const router = useRouter();
  const { t } = useLanguage();
  const say = useFieldError();
  const [step, setStep] = useState(0);
  const [refused, setRefused] = useState<React.ReactNode>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      full_name: "",
      email: "",
      password: "",
      student_id: "",
      registration_no: "",
      department_id: "",
      session: "",
      hall_id: "",
      phone: "",
    },
  });
  const {
    register,
    trigger,
    setError,
    control,
    formState: { errors, isSubmitting, isSubmitSuccessful },
  } = form;
  const password = useWatch({ control, name: "password" });

  // A new step starts at its heading, also for somebody who hears the page.
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    heading.current?.focus();
  }, [step]);

  const create = async (values: SignupFormValues) => {
    setRefused(null);
    try {
      const user = await signup(values);
      router.push(withNext(`/verify-email?email=${encodeURIComponent(user.email)}`, next));
    } catch (error) {
      if (error instanceof ApiError && error.code === "email_taken") setStep(0);
      else if (markTaken(error, setError)) return setStep(1);
      setRefused(translateApiError(error, t));
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === FIELDS.length - 1) return form.handleSubmit(create)();
    if (await trigger(FIELDS[step], { shouldFocus: true })) {
      setRefused(null);
      setStep(step + 1);
    }
  };
  const busy = isSubmitting || (isSubmitSuccessful && !refused && step === FIELDS.length - 1 && !Object.keys(errors).length);

  const head = (title: string, body?: string) => (
    <>
      <h1 ref={heading} tabIndex={-1} className="t-h1 outline-none">
        {title}
      </h1>
      {body && <p className="t-lead mt-2">{body}</p>}
    </>
  );
  const [agreeStart, agreeRest] = t.auth.agree.split("{terms}");
  const [agreeMiddle, agreeEnd] = agreeRest.split("{privacy}");

  return (
    <FormProvider {...form}>
      <Steps name={t.auth.steps} current={step} labels={[t.auth.stepAccount, t.auth.stepJu, t.auth.stepPhone]} />
      {step === 0 && (
        <>
          {head(t.auth.signupTitle)}
          <div className="mt-6">
            <GoogleSignIn next={next} onError={setRefused} divider={t.auth.orEmail} hint={t.auth.googleHint} />
          </div>
        </>
      )}
      {step === 1 && head(t.auth.juTitle, t.auth.juBody)}
      {step === 2 && head(t.auth.phoneTitle)}

      <form noValidate onSubmit={onSubmit} className={cn("grid gap-[18px]", step > 0 && "mt-[26px]")}>
        <AuthAlert>{refused}</AuthAlert>
        {step === 0 && (
          <>
            <FormField label={t.auth.fullName} htmlFor="full_name" error={say(errors.full_name)}>
              <Input id="full_name" autoComplete="name" {...register("full_name")} />
            </FormField>
            <FormField label={t.auth.email} htmlFor="email" error={say(errors.email)}>
              <Input id="email" type="email" autoComplete="email" placeholder="you@juniv.edu" {...register("email")} />
            </FormField>
            <div className="grid gap-2.5">
              <FormField label={t.auth.password} htmlFor="password" error={say(errors.password)}>
                <PasswordInput id="password" autoComplete="new-password" {...register("password")} />
              </FormField>
              <PasswordStrength password={password} />
            </div>
          </>
        )}
        {step === 1 && <JuFields />}
        {step === 2 && (
          <>
            <PhoneField />
            <p className="text-ink2">
              {agreeStart}
              <a href="/terms" target="_blank" className={textLinkClass} data-ui-ok="tap">
                {t.auth.agreeTerms}
                <span className="sr-only"> ({t.common.newTab})</span>
              </a>
              {agreeMiddle}
              <a href="/privacy" target="_blank" className={textLinkClass} data-ui-ok="tap">
                {t.auth.agreePrivacy}
                <span className="sr-only"> ({t.common.newTab})</span>
              </a>
              {agreeEnd}
            </p>
          </>
        )}
        <div className="mt-2.5 flex gap-2.5">
          {step > 0 && (
            <Button type="button" size="lg" variant="outline" disabled={busy} onClick={() => setStep(step - 1)}>
              {t.common.back}
            </Button>
          )}
          <Button type="submit" size="lg" className="flex-1" loading={busy} loadingText={t.auth.creating}>
            {step < FIELDS.length - 1 ? t.common.next : t.auth.createAccount}
          </Button>
        </div>
      </form>
      <p className="mt-[22px] text-center">
        {t.auth.haveAccount}{" "}
        <Link href={withNext("/login", next)} className={cn(textLinkClass, "inline-flex min-h-11 items-center")}>
          {t.auth.login}
        </Link>
      </p>
    </FormProvider>
  );
}
