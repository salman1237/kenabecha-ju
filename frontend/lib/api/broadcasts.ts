import { apiFetch } from "@/lib/api/client";
import type { Broadcast, BroadcastAudience, BroadcastReach, Page } from "@/types/api";

export interface BroadcastWords {
  title_en: string;
  title_bn: string;
  body_en: string;
  body_bn: string;
  image_url: string | null;
  link: { kind: "shop" | "listing"; id: string } | null;
}

export function listBroadcasts(offset = 0) {
  return apiFetch<Page<Broadcast> & { left_today: number; waiting: Broadcast[] }>(`/admin/broadcasts?limit=20&offset=${offset}`);
}

/** How many people and phones a message would reach now. */
export function getBroadcastReach(audience: BroadcastAudience, email?: string) {
  const query = new URLSearchParams({ audience });
  if (email) query.set("person_email", email);
  return apiFetch<BroadcastReach>(`/admin/broadcasts/reach?${query}`);
}

export function uploadBroadcastImage(file: File) {
  const formData = new FormData();
  formData.append("file", file);
  return apiFetch<{ image_url: string }>("/admin/broadcasts/image", { method: "POST", body: formData });
}

/** Only to the phones of the admin who asks. */
export function testBroadcast(words: BroadcastWords) {
  return apiFetch<{ phones: number; delivered: number }>("/admin/broadcasts/test", {
    method: "POST",
    body: JSON.stringify(words),
  });
}

export type BroadcastPayload = BroadcastWords & {
  key: string;
  audience: BroadcastAudience;
  person_email: string | null;
  /** Null means now. */
  send_at: string | null;
};

/** The same `key` twice sends once. */
export function sendBroadcast(payload: BroadcastPayload) {
  return apiFetch<Broadcast>("/admin/broadcasts", { method: "POST", body: JSON.stringify(payload) });
}

/** Only while it waits. */
export function changeBroadcast(id: string, payload: BroadcastPayload) {
  return apiFetch<Broadcast>(`/admin/broadcasts/${id}`, { method: "PUT", body: JSON.stringify(payload) });
}

export function cancelBroadcast(id: string) {
  return apiFetch<void>(`/admin/broadcasts/${id}`, { method: "DELETE" });
}
