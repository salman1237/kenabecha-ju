"use client";

import { IdCard, LogIn, Phone } from "lucide-react";

import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/EmptyState";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { withNext } from "@/lib/next";

/** In place of a page that belongs to an account. After logging in, people come back to `next`. */
export function LoginNeeded({ next, plain = false }: { next: string; plain?: boolean }) {
  const { t } = useLanguage();
  const card = (
    <EmptyState
      plain={plain}
      icon={LogIn}
      title={t.auth.loginNeeded}
      description={t.auth.loginNeededBody}
      action={
        <>
          <ButtonLink href={withNext("/login", next)}>{t.auth.login}</ButtonLink>
          <ButtonLink variant="outline" href={withNext("/signup", next)}>
            {t.auth.signup}
          </ButtonLink>
        </>
      }
    />
  );
  return plain ? card : <div className="wrap max-w-2xl py-10 md:py-16">{card}</div>;
}

/** In place of a page for sellers, for somebody who has not said who they are at JU yet. */
export function ProfileNeeded({ next }: { next: string }) {
  const { t } = useLanguage();
  const known = useAuth().user?.ju_verified;
  return (
    <div className="wrap max-w-2xl py-10 md:py-16">
      <EmptyState
        icon={known ? Phone : IdCard}
        title={known ? t.auth.phoneNeeded : t.auth.completeTitle}
        description={known ? t.auth.phoneBody : t.auth.completeBody}
        action={
          <ButtonLink href={withNext("/complete-profile", next)}>{known ? t.auth.phoneAction : t.auth.completeAction}</ButtonLink>
        }
      />
    </div>
  );
}
