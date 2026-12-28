import type { Metadata } from "next";

import { SignupForm } from "@/components/auth/forms/SignupForm";
import { getTexts } from "@/lib/i18n/server";
import { safeNext, type SearchProps } from "@/lib/next";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.auth.signupTitle };
}

export default async function SignupPage({ searchParams }: SearchProps) {
  return <SignupForm next={safeNext((await searchParams).next)} />;
}
