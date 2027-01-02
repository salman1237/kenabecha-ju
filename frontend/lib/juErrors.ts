import type { FieldPath, FieldValues, UseFormSetError } from "react-hook-form";

import { ApiError } from "@/lib/api/client";

const FIELDS: Record<string, [field: string, message: string]> = {
  registration_no_taken: ["registration_no", "registrationNoTaken"],
  session_needed: ["session", "session"],
};

/** The server refuses a number that somebody else has, or asks for a session that the number does not tell. Shows that
 *  at the field, and tells which one it was. */
export function markRefused<T extends FieldValues>(error: unknown, setError: UseFormSetError<T>) {
  const found = error instanceof ApiError && error.code ? FIELDS[error.code] : undefined;
  if (!found) return null;
  setError(found[0] as FieldPath<T>, { message: found[1] }, { shouldFocus: true });
  return found[0];
}
