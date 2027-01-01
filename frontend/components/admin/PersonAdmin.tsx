"use client";

import {
  Ban,
  CircleCheck,
  Clock,
  ExternalLink,
  Flag,
  GraduationCap,
  Hourglass,
  MailWarning,
  ShieldCheck,
  UserRoundX,
  Wifi,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { detailOf, iconOf, nameOf } from "@/components/admin/AuditAdmin";
import { RoleSelect } from "@/components/admin/PersonActions";
import { ActiveButton, LimitButton } from "@/components/admin/SanctionButtons";
import { ListingStatus } from "@/components/listings/ListingStatus";
import { ButtonLink } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { IconTile } from "@/components/ui/icon-tile";
import { PageTitle } from "@/components/ui/page-title";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartImage } from "@/components/ui/SmartImage";
import { Stars } from "@/components/ui/stars";
import { Status } from "@/components/ui/status";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { getAdminPerson, resetSecondStep } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { personName } from "@/lib/people";
import type { AdminPerson, Report } from "@/types/api";

const MISSING = {
  phone: "phone",
  student_id: "studentId",
  registration_no: "registrationNo",
  hall: "hall",
  department: "department",
  session: "session",
  batch: "batch",
} as const;

function Number({ label, value, children }: { label: string; value: number; children?: React.ReactNode }) {
  const { fmt } = useLanguage();
  return (
    <div className="rounded-[20px] bg-surface px-4 pt-[18px] pb-3.5 md:px-[22px]">
      <span className="text-ink2">{label}</span>
      <span className="t-figure mt-1 block text-[2rem]">{fmt.number(value)}</span>
      <span className="block min-h-6 text-sm text-ink2">{children}</span>
    </div>
  );
}

/** The newest of one kind. A kind they have nothing of takes no room. */
function Part({ title, hint, shown, total, all, children }: { title: string; hint?: string; shown: number; total: number; /** The list that holds the rest. */ all?: string; children: React.ReactNode }) {
  const { t, fmt } = useLanguage();
  if (!shown) return null;
  return (
    <Panel aria-label={title}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="t-h3">{title}</h2>
        {shown < total && (
          <span className="text-sm text-ink2">
            {t.admin.person.newest.replace("{n}", fmt.number(shown)).replace("{total}", fmt.number(total))}
          </span>
        )}
      </div>
      {hint && <p className="-mt-2 mb-3 text-ink2">{hint}</p>}
      <ul className="divide-y divide-line">{children}</ul>
      {all && shown < total && (
        <ButtonLink variant="outline" size="sm" href={all} className="mt-3">
          {t.admin.person.seeAll.replace("{n}", fmt.number(total))}
        </ButtonLink>
      )}
    </Panel>
  );
}

const row = "flex flex-wrap items-center gap-x-4 gap-y-2 py-3";

/** One line, which leads to the thing while it is still there. */
function Row({ href, picture, title, below, children }: { href?: string | false; picture: React.ReactNode; title: string; below: string; children?: React.ReactNode }) {
  const inside = (
    <>
      {picture}
      <span className="min-w-0 flex-[1_1_200px]">
        <b className="block leading-snug font-semibold wrap-break-word underline-offset-4 group-hover/row:underline">{title}</b>
        <span className="block text-sm wrap-break-word text-ink2">{below}</span>
      </span>
      {children && <span className="flex flex-wrap items-center gap-x-3 gap-y-2 max-sm:w-full max-sm:pl-16">{children}</span>}
    </>
  );
  return (
    <li>
      {href ? (
        <Link href={href} className={`group/row ${row}`}>
          {inside}
        </Link>
      ) : (
        <div className={row}>{inside}</div>
      )}
    </li>
  );
}

function ReportRow({ report, by }: { report: Report; by: boolean }) {
  const { t, fmt } = useLanguage();
  const words = [t.report[report.reason_code], report.note, by && personName(report.reporter, t), fmt.date(report.created_at)];
  return (
    <Row picture={<IconTile icon={Flag} />} title={report.target_label} below={words.filter(Boolean).join(" · ")}>
      <Status tone={report.status === "pending" ? "hot" : "off"} icon={report.status === "pending" ? Clock : CircleCheck}>
        {report.status === "pending" ? t.admin.pending : t.reportResults[report.status]}
      </Status>
    </Row>
  );
}

export function PersonAdmin({ id }: { id: string }) {
  const { t, fmt } = useLanguage();
  const { user: me } = useAuth();
  const [person, setPerson] = useState<AdminPerson | null>(null);
  const [problem, setProblem] = useState<"failed" | "gone" | null>(null);
  const back = { href: "/admin/users", label: t.admin.users };

  const load = useCallback(() => {
    let here = true;
    getAdminPerson(id).then(
      (next) => {
        if (!here) return;
        setPerson(next);
        setProblem(null);
      },
      // A wrong address is refused before anybody is looked for.
      (error) => here && setProblem(error instanceof ApiError && [404, 422].includes(error.status) ? "gone" : "failed"),
    );
    return () => {
      here = false;
    };
  }, [id]);
  useEffect(load, [load]);

  if (!person)
    return (
      <>
        <PageTitle back={back}>{problem ? t.admin.users : t.common.loading}</PageTitle>
        {problem === "gone" ? (
          <EmptyState icon={UserRoundX} title={t.admin.person.gone} description={t.admin.person.goneBody} />
        ) : problem ? (
          <ErrorState onRetry={load} />
        ) : (
          <div className="grid gap-4" aria-busy="true" aria-label={t.common.loading}>
            <Skeleton className="h-56 rounded-3xl" />
            <Skeleton className="h-32 rounded-[20px]" />
            <Skeleton className="h-72 rounded-3xl" />
          </div>
        )}
      </>
    );

  const { user, counts, missing } = person;
  const words = t.admin.person;
  // As the server said it: a limit that ran out is not sent as one.
  const limited = person.limited;
  const facts: [string, React.ReactNode][] = [
    [t.admin.joined, fmt.date(user.created_at)],
    [words.logsInWith, user.auth_provider === "google" ? words.google : words.password],
    [t.profile.studentId, user.student_id],
    [t.profile.hall, user.hall?.name],
    [t.profile.department, user.department?.name],
    [t.profile.session, user.session],
    [t.profile.batch, user.batch && fmt.plainNumber(user.batch)],
  ];
  const change = (next: Pick<AdminPerson["user"], "role" | "is_active">) => {
    setPerson({ ...person, user: { ...user, role: next.role, is_active: next.is_active } });
    // The record has one entry more now.
    load();
  };
  const states: [boolean, "ok" | "no" | "warn", LucideIcon, string][] = [
    [user.is_active, "ok", CircleCheck, t.statuses.active],
    [!user.is_active, "no", Ban, user.closed_until ? t.admin.sanction.closedUntil.replace("{date}", fmt.date(user.closed_until)) : t.admin.deactivated],
    [limited, "no", Hourglass, t.admin.sanction.limitedUntil.replace("{date}", user.limited_until ? fmt.date(user.limited_until) : "")],
    [!!user.second_on_at, "ok", ShieldCheck, t.admin.second.title],
    [!user.is_verified, "warn", MailWarning, words.notConfirmed],
    [missing.length > 0, "warn", GraduationCap, words.detailsMissing],
  ];

  return (
    <>
      <PageTitle
        back={back}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink variant="outline" size="sm" href={`/profile/${user.id}`} target="_blank">
              <ExternalLink aria-hidden="true" />
              {words.publicProfile}
            </ButtonLink>
            {user.second_on_at && user.id !== me?.id && (
              <ConfirmButton
                variant="outline"
                size="sm"
                title={t.admin.second.resetQuestion.replace("{name}", user.full_name)}
                body={t.admin.second.resetBody}
                action={t.admin.second.reset}
                onConfirm={async () => {
                  await resetSecondStep(user.id);
                  load();
                }}
              >
                {t.admin.second.reset}
              </ConfirmButton>
            )}
            <LimitButton user={user} limited={limited} onChange={change} />
            <ActiveButton user={user} onChange={change} />
          </div>
        }
      >
        {user.full_name}
      </PageTitle>

      <Panel aria-label={user.full_name}>
        <div className="flex flex-wrap items-start gap-x-5 gap-y-4">
          <UserAvatar name={user.full_name} avatarUrl={user.avatar_url} className="size-[84px] text-[1.75rem]" sizes="84px" />
          <div className="min-w-0 flex-[1_1_260px]">
            <p className="text-lg wrap-anywhere">{user.email}</p>
            <p className="mt-1 flex items-center gap-2 text-ink2">
              {person.online ? (
                <>
                  <Wifi className="-mt-0.5 size-5 shrink-0 text-leaf" aria-hidden="true" />
                  <b className="font-semibold text-leaf">{words.online}</b>
                </>
              ) : (
                <>
                  <Clock className="-mt-0.5 size-5 shrink-0" aria-hidden="true" />
                  {person.last_seen_at ? words.lastHere.replace("{when}", fmt.relativeTime(person.last_seen_at)) : words.neverHere}
                </>
              )}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {states.map(
                ([is, tone, icon, label]) =>
                  is && (
                    <Status key={label} tone={tone} icon={icon}>
                      {label}
                    </Status>
                  ),
              )}
            </div>
          </div>
          <RoleSelect user={user} onChange={change} />
        </div>
        {missing.length > 0 && (
          <p className="mt-5 rounded-xl bg-pollen-soft px-4 py-3">
            {words.missing.replace("{what}", missing.map((key) => t.profile[MISSING[key]]).join(", "))}
          </p>
        )}
        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 xl:grid-cols-4">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-sm text-ink2">{label}</dt>
              <dd className="font-[560] wrap-anywhere">{value || <span className="font-normal text-ink2">{t.profile.notSet}</span>}</dd>
            </div>
          ))}
        </dl>
      </Panel>

      <div className="mt-4 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Number label={words.onSale} value={counts.active_listings}>
          {counts.sold_listings > 0 && `${words.sold}: ${fmt.number(counts.sold_listings)}`}
        </Number>
        <Number label={words.chatsAsSeller} value={counts.chats_as_seller}>
          {counts.unanswered > 0 && (
            <b className="font-[580] text-flower-ink">{fmt.count(counts.unanswered, words.unanswered)}</b>
          )}
        </Number>
        <Number label={words.chatsAsBuyer} value={counts.chats_as_buyer}>
          {counts.messages_sent > 0 && fmt.count(counts.messages_sent, words.messagesSent)}
        </Number>
        <Number label={words.reportsAbout} value={counts.reports_about} />
      </div>
      <p className="mt-3.5 max-w-[75ch] text-sm text-ink2">{words.hint}</p>

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5">
        <Part title={words.reportsAbout} hint={words.reportsAboutHint} shown={person.reports_about.length} total={counts.reports_about}>
          {person.reports_about.map((report) => (
            <ReportRow key={report.id} report={report} by />
          ))}
        </Part>
        <Part title={t.admin.listings} shown={person.listings.length} total={counts.listings} all={`/admin/listings?person=${user.id}`}>
          {person.listings.map((listing) => (
            <Row
              key={listing.id}
              href={listing.status !== "removed" && `/listings/${listing.id}`}
              picture={
                <span className="size-12 shrink-0 overflow-hidden rounded-md">
                  <SmartImage src={listing.images[0]?.image_url} alt="" sizes="48px" />
                </span>
              }
              title={listing.title}
              below={[listing.shop?.shop_name, fmt.date(listing.created_at), fmt.count(listing.view_count, t.counts.views)].filter(Boolean).join(" · ")}
            >
              <b className="t-num font-semibold">{fmt.price(listing.price, listing.price_type, null)}</b>
              <ListingStatus status={listing.status} />
            </Row>
          ))}
        </Part>
        <Part title={t.admin.shops} shown={person.shops.length} total={counts.shops}>
          {person.shops.map((shop) => (
            <Row
              key={shop.id}
              href={shop.is_active && `/shops/${shop.slug}`}
              picture={<UserAvatar shop name={shop.shop_name} avatarUrl={shop.logo_url} className="size-12" />}
              title={shop.shop_name}
              below={[shop.shop_type, fmt.date(shop.created_at), fmt.count(shop.listing_count, t.counts.listings)].filter(Boolean).join(" · ")}
            >
              {!shop.is_active && (
                <Status tone="no" icon={Ban}>
                  {t.statuses.removed}
                </Status>
              )}
            </Row>
          ))}
        </Part>
        <Part title={t.profile.reviews} shown={person.ratings.length} total={person.rating_count}>
          {person.ratings.map((rating) => (
            <Row
              key={rating.id}
              picture={<Stars value={rating.stars} label={fmt.count(rating.stars, t.ratings.stars)} />}
              title={rating.review_text || t.admin.noNote}
              below={`${personName(rating.rater, t)} · ${fmt.date(rating.created_at)}`}
            />
          ))}
        </Part>
        <Part title={words.reportsMade} shown={person.reports_made.length} total={counts.reports_made}>
          {person.reports_made.map((report) => (
            <ReportRow key={report.id} report={report} by={false} />
          ))}
        </Part>
        <Part title={words.record} shown={person.record.length} total={person.record.length}>
          {person.record.map((entry) => (
            <Row
              key={entry.id}
              picture={<IconTile icon={iconOf(entry.action)} />}
              title={nameOf(entry.action, t)}
              below={[entry.target_label, detailOf(entry, t), entry.actor_email, fmt.dateTime(entry.created_at)].filter(Boolean).join(" · ")}
            />
          ))}
        </Part>
      </div>
    </>
  );
}
