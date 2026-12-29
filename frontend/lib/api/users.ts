import { apiFetch } from "@/lib/api/client";
import type { BlockedUser, UserProfile } from "@/types/api";

export function getUserProfile(userId: string) {
  return apiFetch<UserProfile>(`/users/${userId}`);
}

/** Whom I blocked, the newest first. */
export function getBlocked() {
  return apiFetch<BlockedUser[]>("/users/blocked");
}

export function blockUser(userId: string) {
  return apiFetch<void>(`/users/${userId}/block`, { method: "PUT" });
}

export function unblockUser(userId: string) {
  return apiFetch<void>(`/users/${userId}/block`, { method: "DELETE" });
}
