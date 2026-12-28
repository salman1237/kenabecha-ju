import { ArrowRight } from "lucide-react";
import Image from "next/image";

import { SignedOut } from "@/components/auth/SignedOut";
import { ButtonLink } from "@/components/ui/button";
import { getTexts } from "@/lib/i18n/server";
import { sectionCopy, sectionDefaults } from "@/lib/sectionCopy";

import type { SectionProps } from "./types";

/** The invitation to join. Members do not see it, whatever the admin has switched on. */
export async function CtaSection({ section }: SectionProps) {
  const { locale, t } = await getTexts();
  const copy = sectionCopy(section, locale, sectionDefaults("cta", t));

  return (
    <SignedOut>
      <section className="wrap">
        <div className="grid items-center overflow-hidden rounded-3xl bg-flower text-on-flower md:grid-cols-2 md:rounded-[32px]">
          <div className="p-7 md:p-16">
            <h2 className="t-display text-[clamp(2.125rem,4vw,3.5rem)]!">{copy("title")}</h2>
            <p className="mt-3.5 max-w-[460px] text-[1.1875rem]">{copy("subtitle")}</p>
            <ButtonLink href="/signup" size="lg" className="light mt-7 bg-surface text-ink hover:bg-sunk">
              {copy("button")}
              <ArrowRight aria-hidden="true" />
            </ButtonLink>
          </div>
          <div className="relative h-[340px] md:h-full md:min-h-[394px]" aria-hidden="true">
            <Image
              src="/drawings/trunk.svg"
              alt=""
              width={293}
              height={293}
              className="absolute top-[42px] left-[4%] w-[46%] rotate-[-7deg] rounded-[20px]"
            />
            <Image
              src="/drawings/fan.svg"
              alt=""
              width={293}
              height={293}
              className="absolute top-[92px] left-[48%] w-[46%] rotate-6 rounded-[20px]"
            />
          </div>
        </div>
      </section>
    </SignedOut>
  );
}
