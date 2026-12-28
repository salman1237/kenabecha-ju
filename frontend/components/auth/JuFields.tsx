"use client";

import { GraduationCap } from "lucide-react";
import { useEffect, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Status } from "@/components/ui/status";
import { useLanguage } from "@/context/LanguageContext";
import { useFieldError } from "@/hooks/useFieldError";
import { getDepartments, getHalls, getSessions } from "@/lib/api/reference";
import type { JuProfileValues } from "@/lib/validation/auth";
import type { Department, Hall, SessionOption } from "@/types/api";

/** Who somebody is at JU. Asked for when signing up, or later from people who came with Google. */
export function JuFields() {
  const { t, fmt } = useLanguage();
  const say = useFieldError();
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<JuProfileValues>();
  const [halls, setHalls] = useState<Hall[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [sessions, setSessions] = useState<SessionOption[]>([]);

  useEffect(() => {
    getHalls().then(setHalls).catch(() => {});
    getDepartments().then(setDepartments).catch(() => {});
    getSessions().then(setSessions).catch(() => {});
  }, []);

  const session = useWatch({ control, name: "session" });
  const batch = sessions.find((s) => s.session === session)?.batch;
  const faculties = [...new Set(departments.map((d) => d.faculty))];
  const two = "grid gap-x-3.5 gap-y-[18px] min-[420px]:grid-cols-2";

  return (
    <>
      <div className={two}>
        <FormField label={t.auth.studentId} htmlFor="student_id" error={say(errors.student_id)}>
          <Input id="student_id" inputMode="numeric" autoComplete="off" {...register("student_id")} />
        </FormField>
        <FormField label={t.auth.registrationNo} htmlFor="registration_no" error={say(errors.registration_no)}>
          <Input id="registration_no" inputMode="numeric" autoComplete="off" {...register("registration_no")} />
        </FormField>
      </div>
      <FormField label={t.auth.department} htmlFor="department_id" error={say(errors.department_id)}>
        {/* The key redraws the select when the list arrives, so that it shows the value that was chosen before. */}
        <NativeSelect id="department_id" key={departments.length} {...register("department_id")}>
          <option value="">{t.auth.choose}</option>
          {faculties.map((faculty) => (
            <optgroup key={faculty} label={faculty}>
              {departments
                .filter((d) => d.faculty === faculty)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </NativeSelect>
      </FormField>
      <div className={two}>
        <FormField label={t.auth.session} htmlFor="session" error={say(errors.session)}>
          <NativeSelect id="session" key={sessions.length} {...register("session")}>
            <option value="">{t.auth.choose}</option>
            {sessions.map((s) => (
              <option key={s.session} value={s.session}>
                {s.session}
              </option>
            ))}
          </NativeSelect>
          <div role="status">
            {batch !== undefined && (
              <Status tone="ok" icon={GraduationCap} className="animate-popin">
                {t.auth.batch.replace("{n}", fmt.plainNumber(batch))}
              </Status>
            )}
          </div>
        </FormField>
        <FormField label={t.auth.hall} htmlFor="hall_id" error={say(errors.hall_id)}>
          <NativeSelect id="hall_id" key={halls.length} {...register("hall_id")}>
            <option value="">{t.auth.choose}</option>
            {halls.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      </div>
    </>
  );
}

export function PhoneField() {
  const { t } = useLanguage();
  const say = useFieldError();
  const {
    register,
    formState: { errors },
  } = useFormContext<JuProfileValues>();
  return (
    <FormField label={t.auth.phone} htmlFor="phone" hint={t.auth.phoneHint} error={say(errors.phone)}>
      <Input id="phone" type="tel" autoComplete="tel" placeholder="01XXXXXXXXX" {...register("phone")} />
    </FormField>
  );
}
