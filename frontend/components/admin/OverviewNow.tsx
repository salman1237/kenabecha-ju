"use client";

import { ArrowRight, Flag, Newspaper, ShieldCheck, Star, Store, Tag, UserRoundPlus, type LucideIcon } from "lucide-react";
import Link from "next/link";

import { IconTile } from "@/components/ui/icon-tile";
import { Panel } from "@/components/ui/panel";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useLanguage } from "@/context/LanguageContext";
import type { AdminNow } from "@/types/api";

type Waits = keyof AdminNow["waiting"];
type Kind = AdminNow["latest"][number]["kind"];

/** What needs a look, the most urgent first, and the list that holds exactly these. */
const WAITS: [Waits, string][] = [
  ["broken", "/admin/health"],
  ["reports", "/admin/reports"],
  ["posts", "/admin/posts"],
  ["unanswered", "/admin/users?stopped=unanswered"],
  ["watched", "/admin/listings?mark=watched"],
  ["doubles", "/admin/listings?mark=double"],
  ["no_category", "/admin/listings?mark=no_category"],
  ["no_photo", "/admin/listings?mark=no_photo"],
  ["empty_shops", "/admin/shops?goods=none"],
];
const TODAY = ["visitors", "lookers", "views", "signups", "listings", "shops", "chats", "messages"] as const;
const ICONS: Record<Kind, LucideIcon> = {
  signup: UserRoundPlus,
  listing: Tag,
  shop: Store,
  post: Newspaper,
  report: Flag,
  review: Star,
};

export function NeedsALook({ waiting }: { waiting: AdminNow["waiting"] }) {
  const { t, fmt } = useLanguage();
  const words = t.admin.now;
  const open = WAITS.filter(([key]) => waiting[key].count > 0);
  return (
    <section aria-labelledby="needs-a-look">
      <h2 id="needs-a-look" className="t-h3 mb-3.5">
        {words.needsALook}
      </h2>
      {open.length ? (
        <ul className="grid gap-4 md:grid-cols-2">
          {open.map(([key, href]) => {
            const { count, since } = waiting[key];
            return (
              <li key={key}>
                <Link
                  href={href}
                  className="group/ask flex h-full items-center gap-[18px] rounded-3xl bg-surface px-[22px] py-5 transition-shadow hover:shadow-[inset_0_0_0_1.5px_var(--ctl)]"
                >
                  <span className="t-figure min-w-[34px] pt-1 text-[2.75rem] text-flower-ink">{fmt.number(count)}</span>
                  <span className="min-w-0 flex-1">
                    <b className="t-h4 block">{words.waits[key].title}</b>
                    <span className="text-ink2">
                      {since ? t.admin.oldest.replace("{when}", fmt.relativeTime(since)) : words.waits[key].hint}
                    </span>
                  </span>
                  <ArrowRight className="size-[22px] shrink-0 transition-transform duration-200 ease-snap group-hover/ask:translate-x-1" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="flex items-center gap-3 rounded-3xl bg-surface px-[22px] py-5">
          <ShieldCheck className="size-7 shrink-0 text-leaf" aria-hidden="true" />
          {words.allFine}
        </p>
      )}
    </section>
  );
}

export function Today({ today }: { today: AdminNow["today"] }) {
  const { t, fmt } = useLanguage();
  const words = t.admin.now;
  return (
    <section aria-labelledby="today">
      <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="today" className="t-h3">
          {words.today}
        </h2>
        <span className="text-sm text-ink2">{words.todayHint}</span>
      </div>
      <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {TODAY.map((key) => (
          <div key={key} className="rounded-[20px] bg-surface px-4 pt-[18px] pb-3.5 md:px-[22px]">
            <dt className="text-ink2">{words.numbers[key]}</dt>
            <dd>
              <span className="t-figure mt-1 block text-[2rem]">{fmt.number(today[key].now)}</span>
              <span className="text-sm text-ink2">{words.before.replace("{n}", fmt.number(today[key].before))}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function Online({ count, people }: { count: number; people: AdminNow["online"] }) {
  const { t, fmt } = useLanguage();
  const words = t.admin.now;
  return (
    <Panel aria-labelledby="online">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <span className="t-figure text-[2.375rem] text-leaf">{fmt.number(count)}</span>
        <h2 id="online" className="t-h3">
          {words.online}
        </h2>
      </div>
      <p className="text-ink2">{words.onlineHint}</p>
      {people.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {people.map((person) => (
            <li key={person.id} className="max-w-full">
              <Link
                href={`/admin/users/${person.id}`}
                className="flex min-h-11 items-center gap-2 rounded-full bg-page py-1 pr-4 pl-1 transition-shadow hover:shadow-[inset_0_0_0_1.5px_var(--ctl)]"
              >
                <UserAvatar name={person.full_name} avatarUrl={person.avatar_url} className="size-9 text-sm" sizes="36px" />
                <span className="truncate pt-0.5 font-[560]">{person.full_name}</span>
              </Link>
            </li>
          ))}
          {count > people.length && (
            <li className="flex min-h-11 items-center px-2 text-ink2">
              {words.more.replace("{n}", fmt.number(count - people.length))}
            </li>
          )}
        </ul>
      )}
    </Panel>
  );
}

export function Latest({ latest }: { latest: AdminNow["latest"] }) {
  const { t, fmt } = useLanguage();
  const words = t.admin.now;
  const hrefOf = ({ kind, id, slug }: AdminNow["latest"][number]) =>
    ({
      signup: `/admin/users/${id}`,
      listing: `/listings/${id}`,
      review: "/admin/reviews",
      shop: `/shops/${slug}`,
      post: "/admin/posts",
      report: "/admin/reports",
    })[kind];
  return (
    <Panel aria-labelledby="latest">
      <h2 id="latest" className="t-h3 mb-2">
        {words.latest}
      </h2>
      {latest.length ? (
        <ol className="divide-y divide-line">
          {latest.map((event) => (
            <li key={`${event.kind}-${event.id}-${event.at}`}>
              <Link href={hrefOf(event)} className="group/event flex items-center gap-3.5 py-3">
                <IconTile icon={ICONS[event.kind]} tone={event.kind === "report" ? "no" : "off"} />
                <span className="min-w-0 flex-1">
                  <b className="block leading-snug font-semibold wrap-break-word underline-offset-4 group-hover/event:underline">{event.label}</b>
                  <span className="block text-sm wrap-break-word text-ink2">
                    {[words.kinds[event.kind], event.by, fmt.relativeTime(event.at)].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-ink2">{t.admin.nothingYet}</p>
      )}
    </Panel>
  );
}
