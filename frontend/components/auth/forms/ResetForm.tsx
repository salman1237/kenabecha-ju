"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, Unlink } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { AuthAlert } from "@/components/auth/AuthAlert";
import { AuthDone } from "@/components/auth/AuthDone";
import { Button, ButtonLink } from "@/components/ui/button";
import { FormField } from "@/components/ui/FormField";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { PasswordStrength } from "@/components/ui/PasswordStrength";
import { useLanguage } from "@/context/LanguageContext";
import { useFieldError } from "@/hooks/useFieldError";
import { resetPassword } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/client";
import { translateApiError } from "@/lib/i18n/errors";
import { type NewPasswordFormValues, newPasswordSchema } from "@/lib/validation/auth";

export function ResetForm({ token }: { token: string }) {
  const { t } = useLanguage();
  const say = useFieldError();
  const [state, setState] = useState<"asking" | "broken" | "done">(token ? "asking" : "broken");
  const [refused, setRefused] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<NewPasswordFormValues>({ resolver: zodResolver(newPasswordSchema), defaultValues: { password: "" } });
  const password = useWatch({ control, name: "password" });

  const onSubmit = async (values: NewPasswordFormValues) => {
    setRefused(null);
    try {
      await resetPassword(token, values.password);
      setState("done");
    } catch (error) {
      if (error instanceof ApiError && error.status === 400) setState("broken");
      else setRefused(translateApiError(error, t));
    }
  };

  if (state === "broken")
    return (
      <AuthDone
        icon={Unlink}
        tone="bg-brick-soft text-brick"
        title={t.auth.linkBroken}
        action={
          <ButtonLink size="lg" href="/forgot-password">
            {t.auth.newLink}
          </ButtonLink>
        }
      >
        {t.auth.linkBrokenBody}
      </AuthDone>
    );
  if (state === "done")
    return (
      <AuthDone
        icon={CircleCheck}
        title={t.auth.passwordChanged}
        action={
          <ButtonLink size="lg" href="/login">
            {t.auth.login}
          </ButtonLink>
        }
      >
        {t.auth.passwordChangedBody}
      </AuthDone>
    );
  return (
    <>
      <h1 className="t-h1">{t.auth.newPasswordTitle}</h1>
      <p className="t-lead mt-2.5 mb-7">{t.auth.newPasswordBody}</p>
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="grid gap-[18px]">
        <AuthAlert>{refused}</AuthAlert>
        <div className="grid gap-2.5">
          <FormField label={t.auth.newPassword} htmlFor="password" error={say(errors.password)}>
            <PasswordInput id="password" autoComplete="new-password" {...register("password")} />
          </FormField>
          <PasswordStrength password={password} />
        </div>
        <Button type="submit" size="lg" loading={isSubmitting}>
          {t.auth.savePassword}
        </Button>
      </form>
    </>
  );
}
