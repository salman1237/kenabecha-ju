import { BellRing, Camera, Download, WifiOff } from "lucide-react";
import Image from "next/image";

import { ButtonLink } from "@/components/ui/button";
import { getTexts } from "@/lib/i18n/server";
import { PLAY_URL } from "@/lib/phoneApp";
import { sectionCopy, sectionDefaults } from "@/lib/sectionCopy";

import type { SectionProps } from "./types";

/** The phone app, with the way to Google Play: a button, and on wide screens a code to scan with the phone. */
export async function PhoneAppSection({ section }: SectionProps) {
  const { locale, t } = await getTexts();
  const copy = sectionCopy(section, locale, sectionDefaults("phone_app", t));
  const reasons = [
    [BellRing, t.phoneApp.reasonPush],
    [Camera, t.phoneApp.reasonSell],
    [WifiOff, t.phoneApp.reasonOffline],
  ] as const;

  return (
    <section className="wrap">
      <div className="grid overflow-hidden rounded-3xl bg-pad text-on-pad md:grid-cols-[1.25fr_1fr] md:rounded-[32px]">
        <div className="p-7 md:p-14 md:pr-6">
          <h2 className="t-display text-[clamp(2.125rem,4vw,3.25rem)]!">{copy("title")}</h2>
          <p className="mt-3.5 max-w-[460px] text-[1.1875rem] text-on-pad2">{copy("subtitle")}</p>
          <ul className="mt-6 grid gap-3.5">
            {reasons.map(([Icon, words]) => (
              <li key={words} className="flex items-center gap-3.5">
                <span className="grid size-11 shrink-0 place-items-center rounded-md bg-pad2">
                  <Icon className="size-[22px]" aria-hidden="true" />
                </span>
                {words}
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-5">
            <ButtonLink href={PLAY_URL} target="_blank" rel="noopener noreferrer" size="lg" className="max-sm:w-full">
              <Download aria-hidden="true" />
              {copy("button")}
              <span className="sr-only"> ({t.common.newTab})</span>
            </ButtonLink>
            <div className="flex items-center gap-3.5 max-md:hidden">
              <Image
                src="/phone-app/play-code.svg"
                alt={t.phoneApp.codeLabel}
                width={104}
                height={104}
                unoptimized
                className="rounded-[10px]"
              />
              <p className="max-w-[120px] text-on-pad2">{t.phoneApp.scan}</p>
            </div>
          </div>
        </div>
        <div className="relative h-[330px] overflow-hidden md:h-full" aria-hidden="true">
          <div className="absolute top-2 left-1/2 w-[250px] -translate-x-1/2 rotate-3 rounded-[38px] bg-[#050c09] p-2 shadow-(--float) ring-1 ring-pad-line md:top-14 md:w-[290px]">
            <Image
              src={`/phone-app/phone-${locale}.webp`}
              alt=""
              width={724}
              height={1556}
              sizes="290px"
              className="w-full rounded-[31px] bg-pad2"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
