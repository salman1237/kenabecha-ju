import { AccountShell } from "@/components/layout/AccountMenu";

export const metadata = { robots: { index: false, follow: false } };

export default function MyShopsLayout({ children }: { children: React.ReactNode }) {
  return <AccountShell>{children}</AccountShell>;
}
