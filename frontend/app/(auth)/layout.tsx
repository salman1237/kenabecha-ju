import { AuthHeader } from "@/components/auth/AuthHeader";
import { AuthSide } from "@/components/auth/AuthSide";

/** Pages for signing in fill the screen: the form on the left, the line with things for sale on the right. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-surface lg:grid-cols-2">
      <div className="flex min-w-0 flex-col px-4 pt-3 pb-7 md:px-10 md:pt-[22px] md:pb-10">
        <AuthHeader />
        <div className="mx-auto w-full max-w-[440px] py-[26px] md:my-auto md:py-9">{children}</div>
      </div>
      <AuthSide />
    </div>
  );
}
