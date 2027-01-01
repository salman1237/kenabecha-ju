import { apiFetch } from "@/lib/api/client";
import type { AdminAnnouncement, AdminDashboard, AssistantSettings, BulkResult, Removal } from "@/types/api";

export function getAdminDashboard(days: number) {
  return apiFetch<AdminDashboard>(`/admin/dashboard?days=${days}`);
}

export function bulkRemoveListings(ids: string[], why: Removal) {
  return apiFetch<BulkResult>("/admin/listings/remove-many", {
    method: "POST",
    body: JSON.stringify({ ids, ...why }),
  });
}

export function bulkSetListingCategory(ids: string[], categoryId: string) {
  return apiFetch<BulkResult>("/admin/listings/bulk-category", {
    method: "POST",
    body: JSON.stringify({ ids, category_id: categoryId }),
  });
}

export function bulkSetListingTop(ids: string[], isTop: boolean) {
  return apiFetch<BulkResult>("/admin/listings/bulk-top", {
    method: "POST",
    body: JSON.stringify({ ids, is_top: isTop }),
  });
}

export function bulkRemoveShops(ids: string[], why: Removal) {
  return apiFetch<BulkResult>("/admin/shops/remove-many", {
    method: "POST",
    body: JSON.stringify({ ids, ...why }),
  });
}

export function bulkApprovePosts(ids: string[]) {
  return apiFetch<BulkResult>("/admin/posts/bulk-approve", {
    method: "POST",
    body: JSON.stringify({ ids }),
  });
}

export function bulkRejectPosts(ids: string[], reason: string) {
  return apiFetch<BulkResult>("/admin/posts/bulk-reject", {
    method: "POST",
    body: JSON.stringify({ ids, reason }),
  });
}

export function bulkUnpublishPosts(ids: string[]) {
  return apiFetch<BulkResult>("/admin/posts/bulk-unpublish", {
    method: "POST",
    body: JSON.stringify({ ids }),
  });
}

export function bulkDeletePosts(ids: string[]) {
  return apiFetch<BulkResult>("/admin/posts/bulk-delete", {
    method: "POST",
    body: JSON.stringify({ ids }),
  });
}

export function getAnnouncement() {
  return apiFetch<AdminAnnouncement>("/admin/announcement");
}

/** Only the keys sent are changed. */
export function setAnnouncement(payload: Partial<AdminAnnouncement>) {
  return apiFetch<AdminAnnouncement>("/admin/announcement", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function getAssistantSettings() {
  return apiFetch<AssistantSettings>("/admin/assistant");
}

export function setAssistantSettings(payload: Partial<AssistantSettings>) {
  return apiFetch<AssistantSettings>("/admin/assistant", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}
