import type { FieldPath, FieldValues, UseFormSetError } from "react-hook-form";

import { ApiError } from "@/lib/api/client";

/** The server refuses a number that somebody else has. Shows that at the field, and tells which one it was. */
export function markTaken<T extends FieldValues>(error: unknown, setError: UseFormSetError<T>) {
  if (!(error instanceof ApiError) || error.status !== 409) return null;
  const field = error.code === "registration_no_taken" ? "registration_no" : error.code === "student_id_taken" ? "student_id" : null;
  if (field)
    setError(field as FieldPath<T>, { message: field === "student_id" ? "studentIdTaken" : "registrationNoTaken" }, { shouldFocus: true });
  return field;
}
