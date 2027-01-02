import { apiFetch } from "@/lib/api/client";
import type { Department, Hall, RegistrationInfo, SessionOption } from "@/types/api";

export function getHalls() {
  return apiFetch<Hall[]>("/reference/halls");
}

export function getDepartments() {
  return apiFetch<Department[]>("/reference/departments");
}

export function readRegistration(number: string) {
  return apiFetch<RegistrationInfo>(`/reference/registration/${encodeURIComponent(number)}`);
}

export function getSessions() {
  return apiFetch<SessionOption[]>("/reference/sessions");
}
