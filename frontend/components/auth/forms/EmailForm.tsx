"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { AuthAlert } from "@/components/auth/AuthAlert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/context/LanguageContext";
import { useFieldError } from "@/hooks/useFieldError";
import { translateApiError } from "@/lib/i18n/errors";
import { type EmailFormValues, emailSchema } from "@/lib/validation/auth";

/** Asks for an email address and has something sent to it. */
export function EmailForm({ action, send }: { action: string; send: (email: string) => Promise<void> }) {
  const { t } = useLanguage();
  const say = useFieldError();
  const [refused, setRefused] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<EmailFormValues>({ resolver: zodResolver(emailSchema) });

  const onSubmit = async ({ email }: EmailFormValues) => {
    setRefused(null);
    await send(email).catch((error) => setRefused(translateApiError(error, t)));
  };
  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="grid gap-[18px]">
      <AuthAlert>{refused}</AuthAlert>
      <FormField label={t.auth.email} htmlFor="email" error={say(errors.email)}>
        <Input id="email" type="email" autoComplete="email" placeholder="you@juniv.edu" {...register("email")} />
      </FormField>
      <Button type="submit" size="lg" loading={isSubmitting}>
        {action}
      </Button>
    </form>
  );
}
