"use client";

import {
  ArrowUpDown,
  Award,
  Ban,
  BellRing,
  CircleCheck,
  CircleX,
  EyeOff,
  Flag,
  Hourglass,
  FolderInput,
  Lock,
  type LucideIcon,
  Megaphone,
  Plus,
  RotateCcw,
  Settings,
  ShieldCheck,
  SquarePen,
  Star,
  Trash2,
  UserCheck,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { type Column, DataTable } from "@/components/admin/DataTable";
import { NativeSelect } from "@/components/ui/native-select";
import { useLanguage } from "@/context/LanguageContext";
import { useAdminList } from "@/hooks/useAdminList";
import { type Ask, listAuditActions, listAuditLog } from "@/lib/api/admin";
import { categoryName } from "@/lib/categories";
import type { Translations } from "@/messages/en";
import type { AuditLogEntry, ReportReason, UserRole } from "@/types/api";

const ICONS: Record<string, LucideIcon> = {
  approved: CircleCheck,
  rejected: CircleX,
  unpublished: EyeOff,
  removed: Trash2,
  deleted: Trash2,
  created: Plus,
  updated: SquarePen,
  reordered: ArrowUpDown,
  deactivated: Ban,
  reactivated: UserCheck,
  role_changed: UserCheck,
  top_changed: Award,
  category_changed: FolderInput,
  featured: Star,
  resolved: Flag,
  restored: RotateCcw,
  limited: Hourglass,
  limit_ended: RotateCcw,
  checked: CircleCheck,
  hidden: Trash2,
  shown: RotateCcw,
  sent: BellRing,
  scheduled: BellRing,
  cancelled: CircleX,
};

export const iconOf = (action: string) =>
  action.startsWith("announcement") ? Megaphone : action.startsWith("second_step") ? ShieldCheck : (ICONS[action.split(".")[1]] ?? Settings);

export const nameOf = (action: string, t: Translations) =>
  t.auditActions[action.replace(".", "_") as keyof Translations["auditActions"]] ?? action;

/** The part of an entry that says more than its name: from what to what, or why. */
export function detailOf({ action, detail }: Pick<AuditLogEntry, "action" | "detail">, t: Translations): string {
  if (!detail) return "";
  if (detail.time_over) return t.admin.sanction.timeOver;
  const until = typeof detail.until === "string" ? `${t.admin.untilLabel} ${detail.until.slice(0, 10)}` : "";
  if (action === "user.role_changed")
    return `${t.roles[detail.from as UserRole] ?? detail.from} → ${t.roles[detail.to as UserRole] ?? detail.to}`;
  if (action === "listing.top_changed") return detail.is_top ? t.admin.on : t.admin.off;
  if (action === "listing.category_changed")
    return `${detail.from ? categoryName(String(detail.from), t) : t.admin.none} → ${categoryName(String(detail.to), t)}`;
  if (typeof detail.reason === "string") return detail.reason;
  if (typeof detail.removal_reason === "string")
    return [until, t.report[detail.removal_reason as ReportReason] ?? detail.removal_reason, detail.note].filter(Boolean).join(" · ");
  // Whose it was and what it was before are for the way back, not for reading.
  if (/^(listing|shop)\.(removed|restored)$/.test(action) && !detail.report_reason) return "";
  if (typeof detail.report_reason === "string") {
    const reason = t.report[detail.report_reason as ReportReason] ?? detail.report_reason;
    const decision = t.reportResults[detail.decision as keyof Translations["reportResults"]];
    return [decision, until, `${t.admin.report}: ${reason}`, detail.note].filter(Boolean).join(" · ");
  }
  return Object.entries(detail)
    .filter(([key]) => !key.endsWith("_id"))
    .map(([key, value]) => {
      if (Array.isArray(value)) return `${key}: ${value.length}`;
      if (value && typeof value === "object") return `${key}: ${Object.keys(value).join(", ")}`;
      return `${key}: ${value}`;
    })
    .join(" · ");
}

export function AuditAdmin() {
  const { t, fmt } = useLanguage();
  const [action, setAction] = useState("");
  const [actions, setActions] = useState<string[]>([]);
  const list = useAdminList<AuditLogEntry>(useCallback((ask: Ask) => listAuditLog(ask, action), [action]));

  useEffect(() => {
    // From the record itself, so the filter only offers what is in it.
    listAuditActions().then(setActions, () => {});
  }, []);

  const columns = useMemo<Column<AuditLogEntry>[]>(
    () => [
      {
        key: "when",
        sorts: true,
        header: t.admin.when,
        value: (e) => e.created_at,
        className: "lg:w-[19%]",
        cell: (e) => <span className="t-num">{fmt.dateTime(e.created_at)}</span>,
      },
      {
        key: "who",
        sorts: true,
        header: t.admin.who,
        value: (e) => e.actor_email,
        cell: (e) => (
          <span className="max-lg:text-right">
            <span className="block wrap-anywhere">{e.actor_email}</span>
            <span className="block text-sm text-ink2">{t.roles[e.actor_role as UserRole] ?? e.actor_role}</span>
          </span>
        ),
      },
      {
        key: "action",
        sorts: true,
        header: t.admin.action,
        value: (e) => nameOf(e.action, t),
        cell: (e) => {
          const Icon = iconOf(e.action);
          return (
            <span className="flex items-center gap-2.5 font-semibold">
              <Icon className="-mt-0.5 size-5 shrink-0" aria-hidden="true" />
              {nameOf(e.action, t)}
            </span>
          );
        },
      },
      {
        key: "target",
        sorts: true,
        header: t.admin.target,
        value: (e) => e.target_label ?? e.target_id ?? "",
        cell: (e) => <span className="wrap-anywhere">{e.target_label ?? e.target_id?.slice(0, 8) ?? t.admin.none}</span>,
      },
      {
        key: "detail",
        header: t.admin.detail,
        value: (e) => detailOf(e, t),
        cell: (e) => <span className="line-clamp-3 text-ink2 wrap-anywhere">{detailOf(e, t) || t.admin.none}</span>,
      },
    ],
    [t, fmt],
  );

  return (
    <DataTable
      {...list}
      title={t.admin.audit}
      onRetry={list.load}
      onMore={list.more}
      columns={columns}
      nameOf={(e) => e.target_label ?? e.action}
      searchLabel={t.admin.searchAudit}
      filter={{
        on: !!action,
        node: (
          <NativeSelect
            aria-label={t.admin.action}
            value={action}
            onChange={(e) => setAction(e.target.value)}
            wrapperClassName="flex-[0_1_230px]"
          >
            <option value="">{t.admin.everything}</option>
            {actions.map((key) => (
              <option key={key} value={key}>
                {nameOf(key, t)}
              </option>
            ))}
          </NativeSelect>
        ),
      }}
      exportName="audit-log"
      note={
        <p className="mt-3.5 flex items-center gap-2 text-sm text-ink2">
          <Lock className="-mt-0.5 size-[18px] shrink-0" aria-hidden="true" />
          {t.admin.auditHint}
        </p>
      }
    />
  );
}
