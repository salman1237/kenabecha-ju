import type { Metadata } from "next";

import { CompleteProfileForm } from "@/components/auth/forms/CompleteProfileForm";
import { getTexts } from "@/lib/i18n/server";
import { safeNext, type SearchProps } from "@/lib/next";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.auth.completeTitle };
}

export default async function CompleteProfilePage({ searchParams }: SearchProps) {
  return <CompleteProfileForm next={safeNext((await searchParams).next)} />;
}
