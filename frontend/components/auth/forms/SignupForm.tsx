"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";

import { Agree } from "@/components/auth/Agree";
import { AuthAlert } from "@/components/auth/AuthAlert";
import { GoogleSignIn } from "@/components/auth/GoogleSignInButton";
import { JuEmailCard } from "@/components/auth/JuEmailCard";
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
import { markRefused } from "@/lib/juErrors";
import { withNext } from "@/lib/next";
import { cn } from "@/lib/utils";
import { filledIn, isJuEmail, juSignupSchema, type SignupFormValues, signupSchema } from "@/lib/validation/auth";

export function SignupForm({ next }: { next: string }) {
  const router = useRouter();
  const { t } = useLanguage();
  const say = useFieldError();
  const [step, setStep] = useState(0);
  const [refused, setRefused] = useState<React.ReactNode>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useForm<SignupFormValues>({
    resolver: (values, context, options) =>
      zodResolver(isJuEmail(values.email) ? juSignupSchema : signupSchema)(values, context, options),
    defaultValues: {
      full_name: "",
      email: "",
      password: "",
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
  const [password, email] = useWatch({ control, name: ["password", "email"] });
  // Their email says who they are. Buyers call sellers, so the phone number is asked from everybody.
  const known = isJuEmail(email);

  // A new step starts at its heading, also for somebody who hears the page.
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    heading.current?.focus();
  }, [step]);

  const create = async ({ email, password, full_name, phone, ...ju }: SignupFormValues) => {
    setRefused(null);
    try {
      const user = await signup({ email, password, full_name, phone, ...(known ? {} : filledIn(ju)) });
      router.push(withNext(`/verify-email?email=${encodeURIComponent(user.email)}`, next));
    } catch (error) {
      if (error instanceof ApiError && error.code === "email_taken") setStep(0);
      else if (markRefused(error, setError)) return;
      setRefused(translateApiError(error, t));
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) return form.handleSubmit(create)();
    if (await trigger(["full_name", "email", "password"], { shouldFocus: true })) {
      setRefused(null);
      setStep(1);
    }
  };
  const busy = isSubmitting || (isSubmitSuccessful && !refused && step === 1 && !Object.keys(errors).length);

  const head = (title: string, body?: string) => (
    <>
      <h1 ref={heading} tabIndex={-1} className="t-h1 outline-none">
        {title}
      </h1>
      {body && <p className="t-lead mt-2">{body}</p>}
    </>
  );

  return (
    <FormProvider {...form}>
      <Steps name={t.auth.steps} current={step} labels={[t.auth.stepAccount, known ? t.auth.stepPhone : t.auth.stepJu]} />
      {step === 0 && (
        <>
          {head(t.auth.signupTitle)}
          <div className="mt-6 grid gap-[18px]">
            <JuEmailCard />
            <div>
              <GoogleSignIn next={next} onError={setRefused} divider={t.auth.orEmail} hint={t.auth.googleHint} />
            </div>
          </div>
        </>
      )}
      {step === 1 && (known ? head(t.auth.phoneTitle, t.auth.juKnownBody) : head(t.auth.juTitle, t.auth.juBody))}

      <form noValidate onSubmit={onSubmit} className={cn("grid gap-[18px]", step > 0 && "mt-[26px]")}>
        <AuthAlert>{refused}</AuthAlert>
        {step === 0 && (
          <>
            <FormField label={t.auth.fullName} htmlFor="full_name" error={say(errors.full_name)}>
              <Input id="full_name" autoComplete="name" {...register("full_name")} />
            </FormField>
            <FormField label={t.auth.email} htmlFor="email" error={say(errors.email)}>
              <Input id="email" type="email" autoComplete="email" placeholder="20231234567@juniv.edu" {...register("email")} />
            </FormField>
            <div className="grid gap-2.5">
              <FormField label={t.auth.password} htmlFor="password" error={say(errors.password)}>
                <PasswordInput id="password" autoComplete="new-password" {...register("password")} />
              </FormField>
              <PasswordStrength password={password} />
            </div>
          </>
        )}
        {step === 1 && (
          <>
            {!known && <JuFields />}
            <PhoneField />
            <Agree />
          </>
        )}
        <div className="mt-2.5 flex gap-2.5">
          {step > 0 && (
            <Button type="button" size="lg" variant="outline" disabled={busy} onClick={() => setStep(0)}>
              {t.common.back}
            </Button>
          )}
          <Button type="submit" size="lg" className="flex-1" loading={busy} loadingText={t.auth.creating}>
            {step === 0 ? t.common.next : t.auth.createAccount}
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
