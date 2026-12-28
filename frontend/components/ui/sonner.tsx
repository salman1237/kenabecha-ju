"use client";

import { CircleAlert, CircleCheck, Info, LoaderCircle, TriangleAlert } from "lucide-react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

import { useLanguage } from "@/context/LanguageContext";

/** Short messages about what just happened. Dark on a light page and light on a dark one. */
const Toaster = (props: ToasterProps) => {
  const { t } = useLanguage();
  return (
    <Sonner
      position="bottom-center"
      offset={24}
      mobileOffset={{ bottom: "calc(var(--bar) + 0.75rem)", left: 16, right: 16 }}
      duration={5000}
      containerAriaLabel={t.nav.notifications}
      icons={{
        success: <CircleCheck className="size-[22px]" />,
        info: <Info className="size-[22px]" />,
        warning: <TriangleAlert className="size-[22px]" />,
        error: <CircleAlert className="size-[22px]" />,
        loading: <LoaderCircle className="size-[22px] animate-turn" />,
      }}
      style={{ fontFamily: "inherit" }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex w-full items-center gap-3 rounded-xl bg-ink px-4 pt-3.5 pb-3 font-medium text-page shadow-float md:w-(--width)",
          content: "min-w-0 flex-1",
          description: "text-sm opacity-85",
          icon: "shrink-0",
          actionButton:
            "-my-1.5 min-h-11 shrink-0 rounded-md px-[15px] pt-0.5 font-semibold shadow-[inset_0_0_0_1.5px_currentColor]",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
