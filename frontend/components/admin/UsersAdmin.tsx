"use client";

import { Ban, CircleCheck } from "lucide-react";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";

import { type Column, DataTable } from "@/components/admin/DataTable";
import { Button } from "@/components/ui/button";
import { ConfirmButton, ConfirmDialog } from "@/components/ui/confirm-button";
import { NativeSelect } from "@/components/ui/native-select";
import { Status } from "@/components/ui/status";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useAdminList } from "@/hooks/useAdminList";
import { useDebounce } from "@/hooks/useDebounce";
import { listAdminUsers, setUserActive, setUserRole } from "@/lib/api/admin";
import { translateApiError } from "@/lib/i18n/errors";
import type { AdminUser, UserRole } from "@/types/api";

const ROLES: UserRole[] = ["user", "moderator", "admin"];

export function UsersAdmin() {
  const { t, fmt } = useLanguage();
  const { user: me } = useAuth();
  const [query, setQuery] = useState("");
  const asked = useDebounce(query, 250);
  // The server searches in everybody, also by student ID, which is not in every row here.
  const list = useAdminList<AdminUser>(useCallback((offset: number) => listAdminUsers(asked.trim(), offset), [asked]));
  const [role, setRole] = useState<UserRole | "">("");
  const [change, setChange] = useState<{ user: AdminUser; role: UserRole } | null>(null);
  const [asking, setAsking] = useState(false);
  const { patch } = list;

  const columns = useMemo<Column<AdminUser>[]>(
    () => [
      {
        key: "name",
        header: t.admin.name,
        value: (u) => u.full_name,
        className: "lg:w-[30%]",
        cell: (u) => (
          <Link href={`/profile/${u.id}`} className="group/row flex min-w-0 items-center gap-3">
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
        header: t.profile.studentId,
        value: (u) => u.student_id ?? "",
        cell: (u) => u.student_id ?? <span className="text-ink2">{t.profile.notSet}</span>,
      },
      {
        key: "role",
        header: t.admin.role,
        value: (u) => u.role,
        cell: (u) =>
          // The server refuses a change to your own role.
          u.id === me?.id ? (
            <b className="font-semibold">{t.roles[u.role]}</b>
          ) : (
            <NativeSelect
              aria-label={t.admin.roleOf.replace("{name}", u.full_name)}
              value={u.role}
              onChange={(e) => {
                setChange({ user: u, role: e.target.value as UserRole });
                setAsking(true);
              }}
              wrapperClassName="w-[160px]"
              className="min-h-[46px]"
            >
              {ROLES.map((key) => (
                <option key={key} value={key}>
                  {t.roles[key]}
                </option>
              ))}
            </NativeSelect>
          ),
      },
      {
        key: "status",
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
        header: t.admin.joined,
        value: (u) => u.created_at,
        cell: (u) => <span className="whitespace-nowrap">{fmt.date(u.created_at)}</span>,
      },
    ],
    [t, fmt, me?.id],
  );

  return (
    <>
      <DataTable
        {...list}
        title={t.admin.users}
        onRetry={list.load}
        onMore={list.more}
        columns={columns}
        nameOf={(u) => u.full_name}
        searchLabel={t.admin.searchUsers}
        search={{ value: query, onChange: setQuery }}
        filter={{
          on: !!role,
          keep: role ? (u) => u.role === role : undefined,
          node: (
            <NativeSelect
              aria-label={t.admin.role}
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole | "")}
              wrapperClassName="flex-[0_1_210px]"
            >
              <option value="">{t.admin.anyRole}</option>
              {ROLES.map((key) => (
                <option key={key} value={key}>
                  {t.roles[key]}
                </option>
              ))}
            </NativeSelect>
          ),
        }}
        exportName="users"
        note={<p className="mt-3.5 max-w-[70ch] text-sm text-ink2">{t.admin.rolesHint}</p>}
        actions={(u) =>
          u.id === me?.id ? (
            <span className="text-ink2 lg:px-3">{t.admin.you}</span>
          ) : u.is_active ? (
            <ConfirmButton
              variant="outline"
              size="sm"
              title={t.admin.deactivateQuestion.replace("{name}", u.full_name)}
              body={t.admin.deactivateBody}
              action={t.admin.deactivate}
              onConfirm={async () => patch(await setUserActive(u.id, false))}
            >
              {t.admin.deactivate}
            </ConfirmButton>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setUserActive(u.id, true).then(patch, (err) => toast.error(translateApiError(err, t)))}
            >
              {t.admin.reactivate}
            </Button>
          )
        }
      />
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={
          change
            ? t.admin.roleQuestion.replace("{name}", change.user.full_name).replace("{role}", t.roles[change.role])
            : ""
        }
        body={change ? t.roleHints[change.role] : ""}
        action={t.admin.changeRole}
        variant="ink"
        onConfirm={async () => {
          if (change) patch(await setUserRole(change.user.id, change.role));
        }}
      />
    </>
  );
}
