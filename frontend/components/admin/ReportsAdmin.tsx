"use client";

import {
  Ban,
  ExternalLink,
  Flag,
  Hourglass,
  ShieldCheck,
  Store,
  Tag,
  Trash2,
  TriangleAlert,
  Undo2,
  User,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { useWaiting } from "@/components/admin/AdminShell";
import { detailOf, iconOf, nameOf } from "@/components/admin/AuditAdmin";
import { DaysField } from "@/components/admin/SanctionButtons";
import { ListingPrice } from "@/components/listings/ListingPrice";
import { Button, ButtonLink } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { ConfirmDialog } from "@/components/ui/confirm-button";
import { ErrorState } from "@/components/ui/ErrorState";
import { FormField } from "@/components/ui/FormField";
import { IconTile } from "@/components/ui/icon-tile";
import { PageTitle } from "@/components/ui/page-title";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartImage } from "@/components/ui/SmartImage";
import { Status, type Tone } from "@/components/ui/status";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { getReportHistory, listAdminReports, listAdminShops, REPORTS, resolveReport } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { getListing } from "@/lib/api/listings";
import { getUserProfile } from "@/lib/api/users";
import { personName } from "@/lib/people";
import { cn } from "@/lib/utils";
import type { Listing, Report, ReportHistory, ReportStatus, Shop, UserProfile } from "@/types/api";

type Action = "dismiss" | "remove" | "warn" | "limit" | "ban";
type Decided = Exclude<ReportStatus, "pending">;

const ACTIONS: Record<Action, { icon: LucideIcon; tone: Tone; result: Decided }> = {
  dismiss: { icon: Undo2, tone: "off", result: "resolved_dismissed" },
  remove: { icon: Trash2, tone: "warn", result: "resolved_removed" },
  warn: { icon: TriangleAlert, tone: "info", result: "resolved_warned" },
  limit: { icon: Hourglass, tone: "warn", result: "resolved_limited" },
  ban: { icon: Ban, tone: "no", result: "resolved_banned" },
};
const RESULTS = Object.fromEntries(Object.values(ACTIONS).map((a) => [a.result, a])) as Record<
  Decided,
  (typeof ACTIONS)[Action]
>;
const KIND_ICONS: Record<Report["target_type"], LucideIcon> = { listing: Tag, shop: Store, user: User };

type Target = { listing?: Listing; person?: UserProfile; shop?: Shop };

/** What the report is about, as it is now. An empty answer means that it is gone or cannot be read. */
async function loadTarget({ target_type, target_id, target_label }: Report): Promise<Target> {
  try {
    if (target_type === "listing") {
      const listing = await getListing(target_id);
      return { listing, person: await getUserProfile(listing.seller.id) };
    }
    if (target_type === "user") return { person: await getUserProfile(target_id) };
    const shop = (await listAdminShops({ q: target_label })).items.find((s) => s.id === target_id);
    return shop ? { shop, person: await getUserProfile(shop.owner_id) } : {};
  } catch {
    return {};
  }
}

/** What happened with the person before, so that nobody has to collect it from other lists. */
function Before({ history }: { history: ReportHistory }) {
  const { t, fmt } = useLanguage();
  const words = t.admin.before;
  const upheld = [...history.same_target, ...history.others].filter((r) => !["pending", "resolved_dismissed"].includes(r.status)).length;
  const lines = [
    words.joined.replace("{date}", fmt.date(history.joined)),
    history.others.length ? fmt.count(history.others.length, words.others) : words.noOthers,
    upheld > 0 && fmt.count(upheld, words.upheld),
    !history.is_active && words.closed,
    history.limited && words.limited,
  ];
  return (
    <section aria-label={words.title} className="my-6">
      <h3 className="t-h4">{words.title.replace("{name}", history.person_name)}</h3>
      <p className="mt-1 text-ink2">{lines.filter(Boolean).join(" ")}</p>
      {history.record.length > 0 && (
        <ul className="mt-2 divide-y divide-line">
          {history.record.slice(0, 5).map((entry) => {
            const Icon = iconOf(entry.action);
            return (
              <li key={entry.id} className="flex items-start gap-3 py-2.5">
                <Icon className="mt-0.5 size-5 shrink-0 text-ink2" aria-hidden="true" />
                <span className="min-w-0">
                  <b className="block font-semibold">{nameOf(entry.action, t)}</b>
                  <span className="block text-sm wrap-anywhere text-ink2">
                    {[entry.target_label, detailOf(entry, t), fmt.date(entry.created_at)].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** One case: every open report about the same thing, decided once. */
function Details({ reports, onDecided }: { reports: Report[]; onDecided: () => void }) {
  const report = reports[0];
  const { t, fmt } = useLanguage();
  const { user } = useAuth();
  const [target, setTarget] = useState<Target | null>(null);
  const [asking, setAsking] = useState<Action>("dismiss");
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [days, setDays] = useState("7");

  const [history, setHistory] = useState<ReportHistory | null>(null);

  useEffect(() => {
    let here = true;
    loadTarget(report).then((found) => here && setTarget(found));
    // Helps to decide, but nobody has to wait for it.
    getReportHistory(report.id).then((found) => here && setHistory(found), () => {});
    return () => {
      here = false;
    };
  }, [report]);

  const kind = report.target_type;
  const earlier = history?.same_target.filter((r) => r.status !== "pending").length ?? 0;
  const { listing, person, shop } = target ?? {};
  const name = person?.full_name ?? t.admin.thisPerson;
  const href =
    kind === "listing"
      ? listing && `/listings/${listing.id}`
      : kind === "user"
        ? `/profile/${report.target_id}`
        : shop?.is_active && `/shops/${shop.slug}`;
  const facts = person && [
    kind !== "user" && t.admin.by.replace("{name}", person.full_name),
    t.admin.joinedOn.replace("{date}", fmt.date(person.created_at)),
    person.average_rating === null
      ? t.admin.notRated
      : t.admin.rated
          .replace("{rating}", fmt.rating(person.average_rating))
          .replace("{count}", fmt.count(person.rating_count, t.counts.ratings)),
  ];
  const actions = (Object.keys(ACTIONS) as Action[]).filter(
    // A person cannot be removed, and nobody can ban themselves.
    (a) => (a !== "remove" || kind !== "user") && (!["limit", "ban"].includes(a) || !person || person.id !== user?.id),
  );
  const timed = asking === "limit" || asking === "ban";
  const words = (text: string) => text.replace("{name}", name).replace("{title}", report.target_label);

  return (
    <Panel aria-label={t.admin.report}>
      <p className="text-ink2">{t.admin.reportedKind[kind]}</p>
      <div className="mt-2.5 flex flex-wrap gap-x-[18px] gap-y-3.5">
        {listing ? (
          <span className="block size-[104px] shrink-0 overflow-hidden rounded-[18px]">
            <SmartImage src={listing.images[0]?.image_url} alt="" sizes="104px" />
          </span>
        ) : (
          kind !== "listing" && (
            <UserAvatar
              shop={kind === "shop"}
              name={report.target_label}
              avatarUrl={kind === "shop" ? shop?.logo_url : person?.avatar_url}
              className="size-[84px] text-[1.75rem]"
            />
          )
        )}
        <div className="min-w-[200px] flex-1">
          <h2 className="t-h2 wrap-break-word">{report.target_label}</h2>
          {listing && <ListingPrice listing={listing} className="my-2" />}
          <p className="text-ink2">
            {target
              ? [...(facts || [t.admin.targetGone]), history && (earlier ? fmt.count(earlier, t.admin.reportedBefore) : t.admin.firstReport)]
                  .filter(Boolean)
                  .join(" ")
              : t.common.loading}
          </p>
        </div>
        {href && (
          <ButtonLink variant="outline" size="sm" href={href} target="_blank" className="self-start">
            <ExternalLink aria-hidden="true" />
            {t.admin.openIt}
          </ButtonLink>
        )}
      </div>
      {person && user?.role === "admin" && (
        <ButtonLink variant="outline" size="sm" href={`/admin/users/${person.id}`} className="mt-4 max-w-full">
          <User aria-hidden="true" />
          <span className="truncate">{t.admin.person.seeEverything.replace("{name}", person.full_name)}</span>
        </ButtonLink>
      )}

      {reports.length > 1 && <p className="mt-6 font-semibold">{fmt.count(reports.length, t.admin.before.people)}</p>}
      <ul className={cn("grid gap-3", reports.length > 1 ? "mt-3 mb-6" : "my-6")}>
        {reports.map((one) => (
          <li key={one.id} className="rounded-[18px] bg-page px-5 pt-5 pb-[18px]">
            <Status tone="no" icon={Flag}>
              {t.report[one.reason_code]}
            </Status>
            <p className="mt-3 mb-2 text-lg leading-relaxed wrap-break-word whitespace-pre-line">
              {one.note ? `“${one.note}”` : t.admin.noNote}
            </p>
            <p className="text-sm text-ink2">
              {personName(one.reporter, t)}, {fmt.dateTime(one.created_at)}
            </p>
          </li>
        ))}
      </ul>
      {history && <Before history={history} />}

      {user?.role === "admin" ? (
        <>
          <h3 className="t-h4 mb-3">{t.admin.whatNow}</h3>
          <div className="grid gap-2.5 md:grid-cols-2">
            {actions.map((action) => (
              <button
                key={action}
                type="button"
                disabled={!target}
                onClick={() => {
                  setAsking(action);
                  setNote("");
                  setDays("7");
                  setOpen(true);
                }}
                className="flex w-full items-center gap-3.5 rounded-[18px] px-4 pt-3.5 pb-3 text-left shadow-[inset_0_0_0_1.5px_var(--line)] transition-shadow hover:shadow-[inset_0_0_0_2px_var(--ink)] disabled:opacity-60"
              >
                <IconTile icon={ACTIONS[action].icon} tone={ACTIONS[action].tone} />
                <span className="min-w-0">
                  <b className="block font-semibold wrap-break-word">{words(t.reportActions[action].label)}</b>
                  <span className="block text-sm text-ink2">{t.reportActions[action].hint}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <p className="rounded-xl bg-sky-soft px-4 py-3">{t.admin.adminDecides}</p>
      )}

      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={words(t.reportActions[asking].question)}
        body={[t.reportActions[asking].body, reports.length > 1 && fmt.count(reports.length, t.admin.before.closesAll)].filter(Boolean).join(" ")}
        action={t.reportActions[asking].button}
        variant={asking === "remove" || asking === "ban" ? "destructive" : "ink"}
        fields={
          <>
            {timed && <DaysField value={days} onChange={setDays} open={asking === "ban"} />}
            <FormField label={t.admin.note} htmlFor="note" hint={t.admin.noteHint} optional>
              <Textarea id="note" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
            </FormField>
          </>
        }
        onConfirm={async () => {
          try {
            await resolveReport(report.id, asking, {
              note: note.trim(),
              days: timed && days ? Number(days) : undefined,
              all: reports.length > 1,
            });
          } catch (error) {
            // Another admin was faster. Show what is still open.
            if (error instanceof ApiError && error.code === "report_decided") onDecided();
            throw error;
          }
          toast.success(t.admin.reportClosed);
          onDecided();
        }}
      />
    </Panel>
  );
}

function DecidedRow({ report }: { report: Report }) {
  const { t, fmt } = useLanguage();
  const status = report.status as Decided;
  return (
    <li className="flex animate-rise flex-wrap items-center gap-x-[18px] gap-y-3 rounded-[20px] bg-surface px-[18px] py-4 md:px-[22px]">
      <IconTile icon={KIND_ICONS[report.target_type]} />
      <div className="min-w-0 flex-[1_1_260px]">
        <b className="font-semibold wrap-break-word">{report.target_label}</b>
        <p className="wrap-break-word text-ink2">
          {[t.report[report.reason_code], report.resolution_note].filter(Boolean).join(". ")}
        </p>
      </div>
      <Status tone={RESULTS[status].tone} icon={RESULTS[status].icon}>
        {t.reportResults[status]}
      </Status>
      <span className="text-sm text-ink2">
        {[report.resolved_by?.full_name, report.resolved_at && fmt.date(report.resolved_at)].filter(Boolean).join(", ")}
      </span>
    </li>
  );
}

export function ReportsAdmin() {
  const { t, fmt } = useLanguage();
  const { waiting, refresh } = useWaiting();
  const [filter, setFilter] = useState<"pending" | "all" | Decided>("pending");
  /** With the filter they belong to: while another one loads, the old ones must not stand under its name. */
  const [state, setState] = useState<{ of: string; reports: Report[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const [more, setMore] = useState(false);

  const load = useCallback(() => {
    // The open ones are there already: the menu counts them.
    if (filter === "pending") return;
    listAdminReports(filter === "all" ? undefined : filter).then(
      (reports) => {
        setState({ of: filter, reports });
        setMore(reports.length === REPORTS);
        setFailed(false);
      },
      () => setFailed(true),
    );
  }, [filter]);
  useEffect(load, [load]);

  const loadMore = async () => {
    if (!state || filter === "pending") return;
    const next = await listAdminReports(filter === "all" ? undefined : filter, state.reports.length).catch(() => null);
    if (!next) return setFailed(true);
    setState({ of: filter, reports: [...state.reports, ...next] });
    setMore(next.length === REPORTS);
  };

  const pending = waiting?.reports ?? null;
  const cases = [...Map.groupBy(pending ?? [], (r) => r.target_id).values()];
  const current = cases.find(([r]) => r.target_id === open) ?? cases[0];
  const known = state?.of === filter ? state.reports : null;
  const decided = known?.filter((r) => r.status !== "pending");
  const skeleton = <Skeleton className="h-80 rounded-3xl" />;

  return (
    <>
      <PageTitle>{t.admin.reports}</PageTitle>
      <div
        role="group"
        aria-label={t.dashboard.status}
        className="-mx-4 mb-[18px] flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0"
      >
        <Chip pressed={filter === "pending"} onClick={() => setFilter("pending")}>
          {t.admin.pending}
          {!!pending?.length && <span className="t-num">{fmt.number(pending.length)}</span>}
        </Chip>
        <Chip pressed={filter === "all"} onClick={() => setFilter("all")}>
          {t.admin.decided}
        </Chip>
        {(Object.keys(RESULTS) as Decided[]).map((key) => (
          <Chip key={key} pressed={filter === key} onClick={() => setFilter(key)}>
            {t.reportResults[key]}
          </Chip>
        ))}
      </div>

      {failed && !known ? (
        <ErrorState
          onRetry={() => {
            load();
            refresh();
          }}
        />
      ) : filter !== "pending" ? (
        !decided ? (
          skeleton
        ) : decided.length ? (
          <>
            <ul className="grid gap-2">
              {decided.map((report) => (
                <DecidedRow key={report.id} report={report} />
              ))}
            </ul>
            {more && (
              <Button variant="outline" className="mt-5" onClick={loadMore}>
                {t.admin.loadMore}
              </Button>
            )}
          </>
        ) : (
          <p className="rounded-[20px] bg-surface px-5 py-8 text-ink2">{t.admin.nothingYet}</p>
        )
      ) : !pending ? (
        skeleton
      ) : current ? (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3.5 xl:grid-cols-[360px_minmax(0,1fr)] xl:gap-5">
          <ul
            aria-label={t.admin.pending}
            className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] md:-mx-8 md:px-8 lg:-mx-10 lg:px-10 xl:mx-0 xl:grid xl:px-0"
          >
            {cases.map((reports) => {
              const [report] = reports;
              const Icon = KIND_ICONS[report.target_type];
              return (
                <li key={report.target_id} className="shrink-0 snap-center max-xl:w-[min(290px,80vw)]">
                  <button
                    type="button"
                    aria-current={reports === current}
                    onClick={() => setOpen(report.target_id)}
                    className={cn(
                      "flex w-full items-center gap-3.5 rounded-[18px] bg-surface px-4 pt-[15px] pb-[13px] text-left transition-shadow hover:shadow-[inset_0_0_0_1.5px_var(--ctl)]",
                      reports === current && "shadow-[inset_0_0_0_2.5px_var(--ink)] hover:shadow-[inset_0_0_0_2.5px_var(--ink)]",
                    )}
                  >
                    <IconTile icon={Icon} />
                    <span className="min-w-0">
                      <b className="block truncate font-semibold">{report.target_label}</b>
                      <span className="block truncate text-sm text-ink2">
                        {reports.length > 1 ? fmt.count(reports.length, t.admin.before.reports) : t.report[report.reason_code]} ·{" "}
                        {fmt.day(report.created_at)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <Details
            key={`${current[0].target_id} ${current.length}`}
            reports={current}
            onDecided={() => {
              refresh();
              load();
            }}
          />
        </div>
      ) : (
        <Panel className="grid animate-popin justify-items-center gap-2.5 py-16 text-center md:py-[72px]">
          <ShieldCheck className="size-12 text-leaf" aria-hidden="true" />
          <h2 className="t-h2">{t.admin.allDecided}</h2>
          <p className="text-lg text-ink2">{t.admin.allDecidedBody}</p>
        </Panel>
      )}
    </>
  );
}
