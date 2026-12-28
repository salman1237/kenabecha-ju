import type { Metadata } from "next";

import { VerifyForm } from "@/components/auth/forms/VerifyForm";
import { getTexts } from "@/lib/i18n/server";
import { safeNext, type SearchProps } from "@/lib/next";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.auth.verifyTitle };
}

export default async function VerifyEmailPage({ searchParams }: SearchProps) {
  const { email, next } = await searchParams;
  return <VerifyForm email={typeof email === "string" ? email : ""} next={safeNext(next)} />;
}
