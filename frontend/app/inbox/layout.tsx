import type { Metadata } from "next";

import { InboxFrame } from "@/components/chat/InboxFrame";
import { getTexts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.inbox.title, robots: { index: false, follow: false } };
}

export default function InboxLayout({ children }: { children: React.ReactNode }) {
  return <InboxFrame>{children}</InboxFrame>;
}
