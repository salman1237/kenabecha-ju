import { apiFetch } from "@/lib/api/client";
import type {
  AdminUser,
  AuditLogEntry,
  Listing,
  ListingStatus,
  Page,
  Post,
  PostStatus,
  Report,
  ReportStatus,
  Shop,
  UserRole,
} from "@/types/api";

export type Sort = { key: string; up: boolean };
/** What a list asks for: from which row on, with which words, in which order. The server looks through everything. */
export type Ask = { offset?: number; q?: string; sort?: Sort };

/** How many rows a list in the admin panel asks for at a time. */
const ROWS = 100;
const rows = ({ offset = 0, q, sort }: Ask, filter: Record<string, string | boolean | undefined> = {}) => {
  const query = new URLSearchParams({ limit: String(ROWS), offset: String(offset) });
  for (const [key, value] of Object.entries({ q, sort: sort?.key, up: sort?.up, ...filter }))
    if (value) query.set(key, String(value));
  return query;
};

export function listAdminUsers(ask: Ask, role?: UserRole) {
  return apiFetch<Page<AdminUser>>(`/admin/users?${rows(ask, { role })}`);
}

export function setUserActive(userId: string, isActive: boolean) {
  return apiFetch<AdminUser>(`/admin/users/${userId}/active?is_active=${isActive}`, { method: "PATCH" });
}

/** Grant or revoke moderator/admin. The API refuses a change to your own role
 *  and refuses to demote the last active admin. */
export function setUserRole(userId: string, role: UserRole) {
  return apiFetch<AdminUser>(`/admin/users/${userId}/role`, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });
}

export function listAdminListings(
  ask: Ask,
  /** A category brings its subcategories along. */
  filter: { status?: ListingStatus; promoted?: boolean; category_id?: string; uncategorized?: boolean },
) {
  return apiFetch<Page<Listing>>(`/admin/listings?${rows(ask, filter)}`);
}

export function removeAdminListing(listingId: string) {
  return apiFetch<Listing>(`/admin/listings/${listingId}`, { method: "DELETE" });
}

export function listAdminShops(ask: Ask, shopType?: string) {
  return apiFetch<Page<Shop>>(`/admin/shops?${rows(ask, { shop_type: shopType })}`);
}

export function listShopTypes() {
  return apiFetch<string[]>("/admin/shops/types");
}

export function removeAdminShop(shopId: string) {
  return apiFetch<Shop>(`/admin/shops/${shopId}`, { method: "DELETE" });
}

export function listAdminReports(status?: ReportStatus) {
  const qs = status ? `?status=${status}` : "";
  return apiFetch<Report[]>(`/admin/reports${qs}`);
}

export function resolveReport(reportId: string, action: "dismiss" | "remove" | "warn" | "ban", resolutionNote?: string) {
  return apiFetch<Report>(`/admin/reports/${reportId}/resolve`, {
    method: "POST",
    body: JSON.stringify({ action, resolution_note: resolutionNote || null }),
  });
}

/** Read-only by design: there is no create, update or delete counterpart. */
export function listAuditLog(ask: Ask, action?: string) {
  return apiFetch<Page<AuditLogEntry>>(`/admin/audit?${rows(ask, { action })}`);
}

export function listAuditActions() {
  return apiFetch<string[]>("/admin/audit/actions");
}

export function listAdminPosts(ask: Ask, status?: PostStatus) {
  return apiFetch<Page<Post>>(`/admin/posts?${rows(ask, { status })}`);
}

export function approvePost(postId: string) {
  return apiFetch<Post>(`/admin/posts/${postId}/approve`, { method: "POST" });
}

export function rejectPost(postId: string, reason: string) {
  return apiFetch<Post>(`/admin/posts/${postId}/reject`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export function unpublishPost(postId: string) {
  return apiFetch<Post>(`/admin/posts/${postId}/unpublish`, { method: "POST" });
}

export function removeAdminPost(postId: string) {
  return apiFetch<Post>(`/admin/posts/${postId}`, { method: "DELETE" });
}
