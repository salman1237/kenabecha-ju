import type { Metadata } from "next";

import { LoginForm } from "@/components/auth/forms/LoginForm";
import { getTexts } from "@/lib/i18n/server";
import { safeNext, type SearchProps } from "@/lib/next";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.auth.login };
}

export default async function LoginPage({ searchParams }: SearchProps) {
  return <LoginForm next={safeNext((await searchParams).next)} />;
}
