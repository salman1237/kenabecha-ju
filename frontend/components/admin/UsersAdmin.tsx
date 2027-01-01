"use client";

import { Ban, CircleCheck } from "lucide-react";
import Link from "next/link";
import { useCallback, useMemo } from "react";

import { type Column, DataTable } from "@/components/admin/DataTable";
import { ROLES, RoleSelect } from "@/components/admin/PersonActions";
import { ActiveButton } from "@/components/admin/SanctionButtons";
import { NativeSelect } from "@/components/ui/native-select";
import { Status } from "@/components/ui/status";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useLanguage } from "@/context/LanguageContext";
import { useAddress } from "@/hooks/useAddress";
import { useAdminList } from "@/hooks/useAdminList";
import { type Ask, listAdminUsers } from "@/lib/api/admin";
import type { AdminUser, PathStep } from "@/types/api";

const STEPS: PathStep[] = ["signed_up", "confirmed", "details", "listed", "asked", "sold"];
const UNANSWERED = "unanswered";
const JOINED = ["7", "30", "90"] as const;

export function UsersAdmin() {
  const { t, fmt } = useLanguage();
  const { put, pick } = useAddress();
  const role = pick("role", ROLES);
  const stopped = pick("stopped", [...STEPS, UNANSWERED]);
  const joined = pick("joined", JOINED);
  const list = useAdminList<AdminUser>(
    useCallback(
      (ask: Ask) =>
        listAdminUsers(ask, {
          role: role || undefined,
          ...(stopped === UNANSWERED ? { unanswered: true } : { stopped: stopped || undefined }),
          joined_days: joined,
        }),
      [role, stopped, joined],
    ),
  );
  const { patch } = list;

  const columns = useMemo<Column<AdminUser>[]>(
    () => [
      {
        key: "name",
        sorts: true,
        header: t.admin.name,
        value: (u) => u.full_name,
        className: "lg:w-[30%]",
        cell: (u) => (
          <Link href={`/admin/users/${u.id}`} className="group/row flex min-w-0 items-center gap-3">
            <UserAvatar name={u.full_name} avatarUrl={null} className="size-11" />
            <span className="min-w-0">
              <span className="block leading-snug font-semibold wrap-break-word underline-offset-4 group-hover/row:underline">
                {u.full_name}
              </span>
              <span className="block text-sm wrap-anywhere text-ink2">{u.email}</span>
            </span>
          </Link>
        ),
      },
      {
        key: "student",
        sorts: true,
        header: t.profile.studentId,
        value: (u) => u.student_id ?? "",
        cell: (u) => u.student_id ?? <span className="text-ink2">{t.profile.notSet}</span>,
      },
      {
        key: "role",
        sorts: true,
        header: t.admin.role,
        value: (u) => u.role,
        cell: (u) => <RoleSelect user={u} onChange={patch} />,
      },
      {
        key: "status",
        sorts: true,
        header: t.dashboard.status,
        value: (u) => (u.is_active ? t.statuses.active : t.admin.deactivated),
        cell: (u) =>
          u.is_active ? (
            <Status tone="ok" icon={CircleCheck}>
              {t.statuses.active}
            </Status>
          ) : (
            <Status tone="no" icon={Ban}>
              {t.admin.deactivated}
            </Status>
          ),
      },
      {
        key: "joined",
        sorts: true,
        header: t.admin.joined,
        value: (u) => u.created_at,
        cell: (u) => <span className="whitespace-nowrap">{fmt.date(u.created_at)}</span>,
      },
    ],
    [t, fmt, patch],
  );

  return (
    <DataTable
      {...list}
      title={t.admin.users}
      onRetry={list.load}
      onMore={list.more}
      columns={columns}
      nameOf={(u) => u.full_name}
      searchLabel={t.admin.searchUsers}
      filter={{
        on: !!role || !!stopped || !!joined,
        node: (
          <>
            <NativeSelect
              aria-label={t.admin.role}
              value={role}
              onChange={(e) => put({ role: e.target.value })}
              wrapperClassName="flex-[0_1_190px]"
            >
              <option value="">{t.admin.anyRole}</option>
              {ROLES.map((key) => (
                <option key={key} value={key}>
                  {t.roles[key]}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              aria-label={t.admin.path.where}
              value={stopped}
              onChange={(e) => put({ stopped: e.target.value })}
              wrapperClassName="flex-[0_1_260px]"
            >
              <option value="">{t.admin.path.anywhere}</option>
              <option value={UNANSWERED}>{t.admin.path.unanswered}</option>
              {STEPS.map((key) => (
                <option key={key} value={key}>
                  {t.admin.path.now[key]}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              aria-label={t.admin.joined}
              value={joined}
              onChange={(e) => put({ joined: e.target.value })}
              wrapperClassName="flex-[0_1_210px]"
            >
              <option value="">{t.admin.path.anyTime}</option>
              {JOINED.map((days) => (
                <option key={days} value={days}>
                  {fmt.count(Number(days), t.admin.path.joinedIn)}
                </option>
              ))}
            </NativeSelect>
          </>
        ),
      }}
      exportName="users"
      note={<p className="mt-3.5 max-w-[70ch] text-sm text-ink2">{t.admin.rolesHint}</p>}
      actions={(u) => <ActiveButton user={u} onChange={patch} />}
    />
  );
}
