"use client";

import Link from "next/link";

import { BrandMark } from "@/components/layout/BrandMark";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { PriceTag } from "@/components/ui/price-tag";
import { useLanguage } from "@/context/LanguageContext";
import { useNavigation } from "@/context/NavigationContext";

/** The small header of the pages for signing in: the way home, the language and the theme. */
export function AuthHeader() {
  const { locale, setLocale, t } = useLanguage();
  const { navbar_controls: controls } = useNavigation();
  return (
    <header className="flex items-center justify-between gap-2.5">
      <Link href="/" aria-label={t.nav.homeLabel} className="flex min-h-11 items-center gap-2.5">
        <BrandMark />
        <span className="pt-1 text-2xl leading-none font-[760] tracking-[-0.02em] [font-stretch:106%] bn:tracking-normal">
          {t.nav.brand}
        </span>
        <PriceTag size="xs" className="-ml-[3px] max-[23.4375rem]:hidden">
          {t.nav.brandTag}
        </PriceTag>
      </Link>
      <div className="flex items-center gap-0.5">
        {controls.language !== false && (
          <Button
            variant="ghost"
            size="sm"
            className="px-3 font-[580]"
            lang={locale === "en" ? "bn" : "en"}
            title={t.nav.switchLanguageLabel}
            onClick={() => setLocale(locale === "en" ? "bn" : "en")}
          >
            {t.nav.switchLanguage}
          </Button>
        )}
        {controls.theme !== false && <ThemeToggle />}
      </div>
    </header>
  );
}
