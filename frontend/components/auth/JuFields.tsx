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
import { getDepartments, getHalls, getSessions, readRegistration } from "@/lib/api/reference";
import type { JuProfileValues } from "@/lib/validation/auth";
import type { Department, Hall, RegistrationInfo, SessionOption } from "@/types/api";

/** Who somebody is at JU, for people without a JU email. Their registration number already says most of it. */
export function JuFields() {
  const { t, fmt } = useLanguage();
  const say = useFieldError();
  const {
    register,
    control,
    setValue,
    formState: { errors, touchedFields },
  } = useFormContext<JuProfileValues>();
  const [halls, setHalls] = useState<Hall[]>([]);
  const [read, setRead] = useState<(RegistrationInfo & { number: string }) | null>(null);

  useEffect(() => {
    getHalls().then(setHalls).catch(() => {});
  }, []);

  const [number, session] = useWatch({ control, name: ["registration_no", "session"] });
  const whole = /^\d{11}$/.test(number.trim()) ? number.trim() : null;
  useEffect(() => {
    if (!whole) return;
    let current = true;
    readRegistration(whole)
      .then((info) => {
        if (!current) return;
        setRead({ ...info, number: whole });
        if (info.department_id) setValue("department_id", info.department_id, { shouldValidate: true });
        if (info.session) setValue("session", "");
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [whole, setValue]);

  const told = read?.number === whole ? read : null;
  // Numbers of older students have another shape and do not tell the session.
  const other = Boolean(number.trim() && !whole && touchedFields.registration_no);
  const askSession = Boolean(errors.session || session || other || (told && !told.session));

  return (
    <>
      <FormField
        label={t.auth.registrationNo}
        htmlFor="registration_no"
        hint={t.auth.registrationHint}
        error={say(errors.registration_no)}
      >
        <Input id="registration_no" inputMode="numeric" autoComplete="off" placeholder="20231234567" {...register("registration_no")} />
        <div role="status">
          {told?.batch && (
            <Status tone="ok" icon={GraduationCap} className="animate-popin">
              {t.auth.batch.replace("{n}", fmt.plainNumber(told.batch))}
            </Status>
          )}
        </div>
      </FormField>
      {askSession && <SessionField />}
      <DepartmentField />
      <FormField label={t.auth.hall} htmlFor="hall_id" error={say(errors.hall_id)}>
        {/* The key redraws the select when the list arrives, so that it shows the value that was chosen before. */}
        <NativeSelect id="hall_id" key={halls.length} {...register("hall_id")}>
          <option value="">{t.auth.choose}</option>
          {halls.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </NativeSelect>
      </FormField>
    </>
  );
}

function SessionField() {
  const { t } = useLanguage();
  const say = useFieldError();
  const {
    register,
    formState: { errors },
  } = useFormContext<JuProfileValues>();
  const [sessions, setSessions] = useState<SessionOption[]>([]);
  useEffect(() => {
    getSessions().then(setSessions).catch(() => {});
  }, []);
  return (
    <FormField label={t.auth.session} htmlFor="session" error={say(errors.session)}>
      <NativeSelect id="session" key={sessions.length} {...register("session")}>
        <option value="">{t.auth.choose}</option>
        {sessions.map((s) => (
          <option key={s.session} value={s.session}>
            {s.session}
          </option>
        ))}
      </NativeSelect>
    </FormField>
  );
}

export function DepartmentField() {
  const { t } = useLanguage();
  const say = useFieldError();
  const {
    register,
    formState: { errors },
  } = useFormContext<JuProfileValues>();
  const [departments, setDepartments] = useState<Department[]>([]);
  useEffect(() => {
    getDepartments().then(setDepartments).catch(() => {});
  }, []);
  const faculties = [...new Set(departments.map((d) => d.faculty))];
  return (
    <FormField label={t.auth.department} htmlFor="department_id" error={say(errors.department_id)}>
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
