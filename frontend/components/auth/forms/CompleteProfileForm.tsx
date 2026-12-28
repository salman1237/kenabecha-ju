"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";

import { AuthAlert } from "@/components/auth/AuthAlert";
import { JuFields, PhoneField } from "@/components/auth/JuFields";
import { LoginNeeded } from "@/components/auth/LoginNeeded";
import { Button, ButtonLink } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { completeProfile } from "@/lib/api/auth";
import { translateApiError } from "@/lib/i18n/errors";
import { markTaken } from "@/lib/juErrors";
import { withNext } from "@/lib/next";
import { type JuProfileValues, juProfileSchema } from "@/lib/validation/auth";

export function CompleteProfileForm({ next }: { next: string }) {
  const router = useRouter();
  const { t } = useLanguage();
  const { user, isLoading, setUser } = useAuth();
  const [refused, setRefused] = useState<string | null>(null);
  const form = useForm<JuProfileValues>({
    resolver: zodResolver(juProfileSchema),
    defaultValues: { student_id: "", registration_no: "", department_id: "", session: "", hall_id: "", phone: "" },
  });

  const finished = user?.profile_complete;
  useEffect(() => {
    if (finished) router.replace(next);
  }, [finished, next, router]);

  if (!isLoading && !user) return <LoginNeeded plain next={withNext("/complete-profile", next)} />;

  const onSubmit = async (values: JuProfileValues) => {
    setRefused(null);
    try {
      setUser(await completeProfile(values));
    } catch (error) {
      if (!markTaken(error, form.setError)) setRefused(translateApiError(error, t));
    }
  };

  return (
    <FormProvider {...form}>
      <h1 className="t-h1">{t.auth.completeTitle}</h1>
      <p className="t-lead mt-2.5 mb-[26px]">{t.auth.completeBody}</p>
      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="grid gap-[18px]">
        <AuthAlert>{refused}</AuthAlert>
        <JuFields />
        <PhoneField />
        <Button type="submit" size="lg" loading={form.formState.isSubmitting || finished} loadingText={t.common.saving}>
          {t.auth.completeSave}
        </Button>
        <ButtonLink variant="ghost" href="/listings">
          {t.auth.notNow}
        </ButtonLink>
      </form>
    </FormProvider>
  );
}
