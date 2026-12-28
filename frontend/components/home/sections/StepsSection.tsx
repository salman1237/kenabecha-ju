import { SectionHeading } from "@/components/ui/panel";
import { formatNumber } from "@/lib/i18n/format";
import { getTexts } from "@/lib/i18n/server";
import { sectionCopy, sectionDefaults } from "@/lib/sectionCopy";

import type { SectionProps } from "./types";

/** "How it works". Numbered, because it is an order: nobody meets before they have talked. */
export async function StepsSection({ section }: SectionProps) {
  const { locale, t } = await getTexts();
  const copy = sectionCopy(section, locale, sectionDefaults("how_it_works", t));

  return (
    <section className="wrap">
      <SectionHeading large title={copy("title")} description={copy("subtitle")} className="mb-9" />
      <ol className="grid gap-8 md:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <li
            key={n}
            className="relative before:absolute before:top-[19px] before:-right-8 before:left-[58px] before:border-t-2 before:border-dashed before:border-ctl last:before:hidden max-md:before:hidden"
          >
            <span className="price-tag" data-size="card" aria-hidden="true">
              <b>{formatNumber(n, locale)}</b>
            </span>
            <h3 className="t-h3 mt-4 md:mt-6">{copy(`step${n}Title`)}</h3>
            <p className="mt-1.5 max-w-[340px] text-ink2">{copy(`step${n}Body`)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
