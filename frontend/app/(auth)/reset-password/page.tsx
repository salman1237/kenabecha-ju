import type { Metadata } from "next";

import { ResetForm } from "@/components/auth/forms/ResetForm";
import { getTexts } from "@/lib/i18n/server";
import type { SearchProps } from "@/lib/next";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.auth.newPasswordTitle };
}

export default async function ResetPasswordPage({ searchParams }: SearchProps) {
  const { token } = await searchParams;
  return <ResetForm token={typeof token === "string" ? token : ""} />;
}
