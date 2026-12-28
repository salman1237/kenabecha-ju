import type { Metadata } from "next";

import { ForgotForm } from "@/components/auth/forms/ForgotForm";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.auth.resetTitle };
}

export default function ForgotPasswordPage() {
  return <ForgotForm />;
}
