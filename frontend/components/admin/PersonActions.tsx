"use client";

import { useState } from "react";

import { ConfirmDialog } from "@/components/ui/confirm-button";
import { NativeSelect } from "@/components/ui/native-select";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { setUserRole } from "@/lib/api/admin";
import type { AdminUser, UserRole } from "@/types/api";

export const ROLES: UserRole[] = ["user", "moderator", "admin"];

type Props = { user: AdminUser; onChange: (user: AdminUser) => void };

/** What a person may do on the site. Asks before it changes, and nobody can change their own. */
export function RoleSelect({ user, onChange }: Props) {
  const { t } = useLanguage();
  const { user: me } = useAuth();
  const [role, setRole] = useState<UserRole>(user.role);
  const [asking, setAsking] = useState(false);
  if (user.id === me?.id) return <b className="font-semibold">{t.roles[user.role]}</b>;
  return (
    <>
      <NativeSelect
        aria-label={t.admin.roleOf.replace("{name}", user.full_name)}
        value={user.role}
        onChange={(e) => {
          setRole(e.target.value as UserRole);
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
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={t.admin.roleQuestion.replace("{name}", user.full_name).replace("{role}", t.roles[role])}
        body={t.roleHints[role]}
        action={t.admin.changeRole}
        variant="ink"
        onConfirm={async () => onChange(await setUserRole(user.id, role))}
      />
    </>
  );
}
