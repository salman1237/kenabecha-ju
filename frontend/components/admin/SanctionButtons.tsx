"use client";

import { Hourglass } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { RemoveDialog } from "@/components/admin/RemoveDialog";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/FormField";
import { NativeSelect } from "@/components/ui/native-select";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { closeUser, endUserLimit, limitUser, setUserActive } from "@/lib/api/admin";
import { translateApiError } from "@/lib/i18n/errors";
import type { AdminUser } from "@/types/api";

const DAYS = [1, 3, 7, 14, 30, 90];

/** For how long. `open` adds "until I open it again", which only closing knows. */
export function DaysField({ value, onChange, open = false }: { value: string; onChange: (days: string) => void; open?: boolean }) {
  const { t, fmt } = useLanguage();
  return (
    <FormField label={t.admin.sanction.howLong} htmlFor="sanction-days">
      <NativeSelect id="sanction-days" value={value} onChange={(e) => onChange(e.target.value)}>
        {DAYS.map((days) => (
          <option key={days} value={days}>
            {fmt.count(days, t.admin.sanction.days)}
          </option>
        ))}
        {open && <option value="">{t.admin.sanction.noEnd}</option>}
      </NativeSelect>
    </FormField>
  );
}

type Props = { user: AdminUser; onChange: (user: AdminUser) => void };

/** Shuts somebody out, for some days or until an admin opens the account, or lets them in again. */
export function ActiveButton({ user, onChange }: Props) {
  const { t } = useLanguage();
  const { user: me } = useAuth();
  const [asking, setAsking] = useState(false);
  const [days, setDays] = useState("7");
  if (user.id === me?.id) return <span className="text-ink2 lg:px-3">{t.admin.you}</span>;
  if (!user.is_active)
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => setUserActive(user.id, true).then(onChange, (err) => toast.error(translateApiError(err, t)))}
      >
        {t.admin.reactivate}
      </Button>
    );
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setAsking(true)}>
        {t.admin.deactivate}
      </Button>
      <RemoveDialog
        open={asking}
        onOpenChange={setAsking}
        title={t.admin.deactivateQuestion.replace("{name}", user.full_name)}
        body={t.admin.sanction.closeBody}
        action={t.admin.deactivate}
        question={t.admin.sanction.why}
        noteFor={t.admin.sanction.noteFor}
        extra={<DaysField value={days} onChange={setDays} open />}
        onRemove={async (why) => onChange(await closeUser(user.id, days ? Number(days) : null, why))}
      />
    </>
  );
}

/** Lets somebody read, but not sell or write, for some days. */
export function LimitButton({ user, limited, onChange }: Props & { limited: boolean }) {
  const { t } = useLanguage();
  const { user: me } = useAuth();
  const [asking, setAsking] = useState(false);
  const [days, setDays] = useState("7");
  if (user.id === me?.id || !user.is_active) return null;
  if (limited)
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => endUserLimit(user.id).then(onChange, (err) => toast.error(translateApiError(err, t)))}
      >
        {t.admin.sanction.endLimit}
      </Button>
    );
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setAsking(true)}>
        <Hourglass aria-hidden="true" />
        {t.admin.sanction.limit}
      </Button>
      <RemoveDialog
        open={asking}
        onOpenChange={setAsking}
        title={t.admin.sanction.limitQuestion.replace("{name}", user.full_name)}
        body={t.admin.sanction.limitBody}
        action={t.admin.sanction.limit}
        question={t.admin.sanction.why}
        noteFor={t.admin.sanction.noteFor}
        extra={<DaysField value={days} onChange={setDays} />}
        onRemove={async (why) => onChange(await limitUser(user.id, Number(days), why))}
      />
    </>
  );
}
