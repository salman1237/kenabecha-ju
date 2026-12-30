import { apiFetch } from "@/lib/api/client";
import type { Conversation, Message } from "@/types/api";

export function contactSeller(listingId: string) {
  return apiFetch<Conversation>(`/listings/${listingId}/contact`, { method: "POST" });
}

export function getConversations(filters: { shopId?: string; personalOnly?: boolean } = {}) {
  const params = new URLSearchParams();
  if (filters.shopId) params.append("shop_id", filters.shopId);
  if (filters.personalOnly) params.append("personal_only", "true");
  const qs = params.toString();
  return apiFetch<Conversation[]>(`/conversations${qs ? `?${qs}` : ""}`);
}

export function getConversation(id: string) {
  return apiFetch<Conversation>(`/conversations/${id}`);
}

export function getMessages(id: string, before?: string) {
  const qs = before ? `?before=${encodeURIComponent(before)}` : "";
  return apiFetch<Message[]>(`/conversations/${id}/messages${qs}`);
}

/** `answers` is the message that this one belongs to. */
export function sendMessage(id: string, content: string, answers?: string) {
  return apiFetch<Message>(`/conversations/${id}/messages`, {
    method: "POST",
    body: JSON.stringify({ content, reply_to_id: answers }),
  });
}

export function markConversationRead(id: string) {
  return apiFetch<void>(`/conversations/${id}/read`, { method: "POST" });
}

export function sendAttachment(id: string, file: File, caption = "", answers?: string) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("caption", caption);
  if (answers) formData.append("reply_to_id", answers);
  return apiFetch<Message>(`/conversations/${id}/attachments`, {
    method: "POST",
    body: formData,
  });
}

export function sendVoice(id: string, recording: Blob, seconds: number, answers?: string) {
  const formData = new FormData();
  formData.append("file", recording, "voice");
  formData.append("seconds", String(seconds));
  if (answers) formData.append("reply_to_id", answers);
  return apiFetch<Message>(`/conversations/${id}/voice`, { method: "POST", body: formData });
}
