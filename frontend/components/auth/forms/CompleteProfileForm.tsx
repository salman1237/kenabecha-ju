"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { BadgeCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";

import { AuthAlert } from "@/components/auth/AuthAlert";
import { GoogleSignIn } from "@/components/auth/GoogleSignInButton";
import { JuEmailCard } from "@/components/auth/JuEmailCard";
import { DepartmentField, JuFields, PhoneField } from "@/components/auth/JuFields";
import { LoginNeeded } from "@/components/auth/LoginNeeded";
import { Button, ButtonLink } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { isNewAccount } from "@/lib/account";
import { completeProfile } from "@/lib/api/auth";
import { translateApiError } from "@/lib/i18n/errors";
import { markRefused } from "@/lib/juErrors";
import { withNext } from "@/lib/next";
import {
  filledIn,
  type JuProfileValues,
  juProfileSchema,
  phoneAndDepartmentSchema,
  phoneOnlySchema,
} from "@/lib/validation/auth";
import type { User } from "@/types/api";

/** What the server does not know yet before somebody may sell. */
export function CompleteProfileForm({ next }: { next: string }) {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  const finished = user?.profile_complete;
  useEffect(() => {
    if (finished) router.replace(next);
  }, [finished, next, router]);

  if (isLoading) return null;
  if (!user) return <LoginNeeded plain next={withNext("/complete-profile", next)} />;
  // Another account starts with an empty form.
  return <MissingDetails key={user.id} user={user} next={next} />;
}

function MissingDetails({ user, next }: { user: User; next: string }) {
  const { t, fmt } = useLanguage();
  const { setUser } = useAuth();
  const [refused, setRefused] = useState<string | null>(null);
  const known = user.ju_verified;
  // A few numbers do not tell the department.
  const [askDepartment] = useState(known && !user.department);
  const form = useForm<JuProfileValues>({
    resolver: zodResolver(!known ? juProfileSchema : askDepartment ? phoneAndDepartmentSchema : phoneOnlySchema),
    defaultValues: {
      phone: user.phone ?? "",
      registration_no: user.registration_no ?? "",
      department_id: user.department?.id ?? "",
      hall_id: user.hall?.id ?? "",
      session: user.session ?? "",
    },
  });

  const onSubmit = async (values: JuProfileValues) => {
    setRefused(null);
    try {
      setUser(await completeProfile(filledIn(values)));
    } catch (error) {
      if (!markRefused(error, form.setError)) setRefused(translateApiError(error, t));
    }
  };
  const place = [user.department?.name, user.batch && t.auth.batch.replace("{n}", fmt.plainNumber(user.batch))].filter(Boolean);
  // The page for selling would only send them back here.
  const later = /^\/(listings|shops\/dashboard)\/new/.test(next) ? "/listings" : next;

  return (
    <FormProvider {...form}>
      {known && (
        <div className="mb-[26px] flex animate-popin gap-3.5 rounded-[20px] bg-leaf-soft p-5">
          <BadgeCheck className="size-[30px] shrink-0 stroke-[1.7] text-leaf" aria-hidden="true" />
          <div className="min-w-0">
            <b className="t-h4">{t.auth.badgeTitle}</b>
            {place.length > 0 && <p className="wrap-break-word">{place.join(" · ")}</p>}
          </div>
        </div>
      )}
      <h1 className="t-h1">{known ? t.auth.phoneTitle : t.auth.completeTitle}</h1>
      <p className="t-lead mt-2.5 mb-[26px]">{known ? t.auth.phoneBody : t.auth.completeBody}</p>
      {/* Only for somebody new: an account that is in use already has its chats and items. */}
      {!known && isNewAccount(user) && (
        <div className="mb-[26px] grid gap-[18px]">
          <JuEmailCard />
          <div>
            <GoogleSignIn next={next} onError={setRefused} divider={t.auth.orFillIn} />
          </div>
        </div>
      )}
      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="grid gap-[18px]">
        <AuthAlert>{refused}</AuthAlert>
        {!known && <JuFields />}
        {askDepartment && <DepartmentField />}
        <PhoneField />
        <Button type="submit" size="lg" loading={form.formState.isSubmitting || user.profile_complete} loadingText={t.common.saving}>
          {t.auth.completeSave}
        </Button>
        <ButtonLink variant="ghost" href={later}>
          {t.auth.notNow}
        </ButtonLink>
      </form>
    </FormProvider>
  );
}
