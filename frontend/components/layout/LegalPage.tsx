import { Eye, Hand, Sun, Users } from "lucide-react";

import { TabLinks } from "@/components/ui/tabs";
import { getTexts } from "@/lib/i18n/server";
import { LEGAL } from "@/messages/legal";

const SAFETY_ICONS = [Sun, Eye, Hand, Users];

/** `**words**` become bold. */
function Rich({ text }: { text: string }) {
  return text.split("**").map((part, i) =>
    i % 2 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    ),
  );
}

export async function LegalPage({ which }: { which: "terms" | "privacy" }) {
  const { locale, t } = await getTexts();
  const text = LEGAL[which][locale];

  return (
    <div className="wrap pt-9 pb-20 md:pt-[52px] md:pb-24">
      <h1 className="t-h1 md:text-[3rem]">{t.legal[which]}</h1>
      <p className="mt-1.5 mb-5 text-ink2">
        {t.legal.updated} {text.updated}
      </p>
      <TabLinks
        label={t.legal.which}
        items={[
          { href: "/terms", label: t.legal.terms, current: which === "terms" },
          { href: "/privacy", label: t.legal.privacy, current: which === "privacy" },
        ]}
      />

      <div className="grid items-start gap-16 pt-6 lg:grid-cols-[270px_minmax(0,1fr)]">
        <nav aria-label={t.legal.onThisPage} className="sticky top-[102px] grid max-lg:hidden">
          {text.sections.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className="flex min-h-11 items-center rounded-[12px] px-3.5 pt-0.5 leading-snug font-[520] text-ink2 transition-colors hover:bg-sunk hover:text-ink"
            >
              {section.title}
            </a>
          ))}
        </nav>

        <article className="max-w-[700px] text-lg leading-[1.62]">
          <p className="t-lead pt-2">{text.intro}</p>
          {text.sections.map((section) => (
            <section key={section.id} id={section.id} className="grid gap-3.5 pt-9">
              <h2 className="t-h2">{section.title}</h2>
              {section.body.map((block, i) =>
                typeof block === "string" ? (
                  <p key={i}>
                    <Rich text={block} />
                  </p>
                ) : section.id === "meeting-safely" ? (
                  <ul key={i} className="grid gap-3.5 rounded-3xl bg-leaf-soft px-[26px] py-6 leading-normal">
                    {block.map((item, n) => {
                      const Icon = SAFETY_ICONS[n % SAFETY_ICONS.length];
                      return (
                        <li key={n} className="flex gap-3.5">
                          <Icon className="mt-0.5 size-[22px] shrink-0 text-leaf" aria-hidden="true" />
                          <span>{item}</span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <ul key={i} className="grid gap-2.5">
                    {block.map((item, n) => (
                      <li
                        key={n}
                        className="relative pl-[26px] before:absolute before:top-[0.65em] before:left-1 before:size-2 before:rounded-full before:bg-ctl"
                      >
                        <Rich text={item} />
                      </li>
                    ))}
                  </ul>
                ),
              )}
            </section>
          ))}
        </article>
      </div>
    </div>
  );
}
