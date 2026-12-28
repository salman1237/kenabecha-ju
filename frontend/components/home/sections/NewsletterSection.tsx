import { NewsletterForm } from "@/components/home/NewsletterForm";
import { Panel } from "@/components/ui/panel";
import { getTexts } from "@/lib/i18n/server";
import { sectionCopy, sectionDefaults } from "@/lib/sectionCopy";

import type { SectionProps } from "./types";

export async function NewsletterSection({ section }: SectionProps) {
  const { locale, t } = await getTexts();
  const copy = sectionCopy(section, locale, sectionDefaults("newsletter", t));

  return (
    <section className="wrap">
      <Panel as="div" className="grid items-center gap-x-12 gap-y-5 p-7 md:grid-cols-2 md:px-10 md:py-9">
        <div>
          <h2 className="t-h2">{copy("title")}</h2>
          <p className="mt-1.5 text-ink2">{copy("body")}</p>
        </div>
        <NewsletterForm />
      </Panel>
    </section>
  );
}
