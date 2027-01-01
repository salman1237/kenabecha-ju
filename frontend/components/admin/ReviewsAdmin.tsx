"use client";

import { CircleCheck, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";

import { type Column, DataTable } from "@/components/admin/DataTable";
import { RemoveDialog, RestoreButton } from "@/components/admin/RemoveDialog";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Stars } from "@/components/ui/stars";
import { Status } from "@/components/ui/status";
import { useLanguage } from "@/context/LanguageContext";
import { useAddress } from "@/hooks/useAddress";
import { useAdminList } from "@/hooks/useAdminList";
import { type Ask, hideReview, listAdminReviews, showReview } from "@/lib/api/admin";
import { personName } from "@/lib/people";
import type { AdminReview } from "@/types/api";

const STARS = ["5", "4", "3", "2", "1"] as const;

/** What people wrote about each other. Staff take a bad one out, and the average follows. */
export function ReviewsAdmin() {
  const { t, fmt } = useLanguage();
  const words = t.admin.reviews;
  const { put, pick } = useAddress();
  const stars = pick("stars", STARS);
  const state = pick("state", ["shown", "removed"]);
  const list = useAdminList<AdminReview>(
    useCallback((ask: Ask) => listAdminReviews(ask, { stars, hidden: state && String(state === "removed") }), [stars, state]),
  );
  const [removing, setRemoving] = useState<AdminReview | null>(null);
  const [asking, setAsking] = useState(false);

  const columns = useMemo<Column<AdminReview>[]>(
    () => [
      {
        key: "stars",
        sorts: true,
        header: words.stars,
        value: (r) => r.stars,
        cell: (r) => <Stars value={r.stars} label={fmt.count(r.stars, t.ratings.stars)} />,
      },
      {
        key: "words",
        header: words.words,
        value: (r) => r.review_text ?? "",
        className: "lg:w-[38%]",
        cell: (r) => (
          <span className="wrap-break-word">
            {r.review_text || <span className="text-ink2">{t.admin.noNote}</span>}
            <span className="block text-sm text-ink2">
              {personName(r.rater, t)} · {r.listing_title}
            </span>
          </span>
        ),
      },
      {
        key: "about",
        header: words.about,
        value: (r) => r.about,
        cell: (r) => (
          <Link href={`/profile/${r.about_user_id}`} className="inline-flex min-h-11 items-center font-semibold wrap-break-word underline-offset-4 hover:underline">
            {r.about}
          </Link>
        ),
      },
      {
        key: "state",
        header: t.dashboard.status,
        value: (r) => (r.hidden_at ? t.statuses.removed : words.shown),
        cell: (r) =>
          r.hidden_at ? (
            <Status tone="no" icon={Trash2}>
              {t.statuses.removed}
            </Status>
          ) : (
            <Status tone="ok" icon={CircleCheck}>
              {words.shown}
            </Status>
          ),
      },
      {
        key: "sent",
        sorts: true,
        header: t.admin.when,
        value: (r) => r.created_at,
        cell: (r) => <span className="whitespace-nowrap">{fmt.date(r.created_at)}</span>,
      },
    ],
    [t, fmt, words],
  );

  return (
    <>
      <DataTable
        {...list}
        title={words.title}
        onRetry={list.load}
        onMore={list.more}
        columns={columns}
        nameOf={(r) => r.review_text || r.listing_title}
        searchLabel={words.search}
        filter={{
          on: !!stars || !!state,
          node: (
            <>
              <NativeSelect aria-label={words.stars} value={stars} onChange={(e) => put({ stars: e.target.value })} wrapperClassName="flex-[0_1_190px]">
                <option value="">{words.anyStars}</option>
                {STARS.map((n) => (
                  <option key={n} value={n}>
                    {fmt.count(Number(n), t.ratings.stars)}
                  </option>
                ))}
              </NativeSelect>
              <NativeSelect aria-label={t.dashboard.status} value={state} onChange={(e) => put({ state: e.target.value })} wrapperClassName="flex-[0_1_190px]">
                <option value="">{t.admin.anyStatus}</option>
                <option value="shown">{words.shown}</option>
                <option value="removed">{t.statuses.removed}</option>
              </NativeSelect>
            </>
          ),
        }}
        exportName="reviews"
        note={<p className="mt-3.5 max-w-[70ch] text-sm text-ink2">{words.hint}</p>}
        actions={(r) =>
          r.hidden_at ? (
            <RestoreButton name={r.listing_title} body={words.restoreBody} onConfirm={async () => list.patch(await showReview(r.id))} />
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setRemoving(r);
                setAsking(true);
              }}
            >
              {t.admin.remove}
            </Button>
          )
        }
      />
      {removing && (
        <RemoveDialog
          open={asking}
          onOpenChange={setAsking}
          title={words.question.replace("{name}", personName(removing.rater, t))}
          body={words.body}
          noteFor={words.noteFor}
          onRemove={async (why) => list.patch(await hideReview(removing.id, why))}
        />
      )}
    </>
  );
}
