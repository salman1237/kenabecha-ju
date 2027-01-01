import { apiFetch } from "@/lib/api/client";

export function countVisit() {
  return apiFetch<void>("/visits", { method: "POST" });
}
