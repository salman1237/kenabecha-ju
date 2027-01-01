import { apiFetch } from "@/lib/api/client";
import type { SecondStep, SecondStepStart } from "@/types/api";

const send = <T>(path: string, code?: string) =>
  apiFetch<T>(`/auth/second-step/${path}`, { method: "POST", ...(code && { body: JSON.stringify({ code }) }) });

export const getSecondStep = () => apiFetch<SecondStep>("/auth/second-step");
export const startSecondStep = () => send<SecondStepStart>("start");
/** Switches it on. The spare codes come this one time. */
export const confirmSecondStep = (code: string) => send<{ spare_codes: string[] }>("confirm", code);
export const passSecondStep = (code: string) => send<void>("pass", code);
export const switchSecondStepOff = (code: string) => send<void>("off", code);
