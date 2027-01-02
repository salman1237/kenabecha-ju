import { apiFetch } from "@/lib/api/client";
import type {
  AdminSetting,
  AdminSettings,
  FacebookPostsDone,
  AdminHealth,
  Listing,
  Mark,
  Shop,
  AdminNow,
  AdminPath,
  AdminPerson,
  AdminReview,
  AdminUser,
  AdminVisitors,
  AuditLogEntry,
  ListingStatus,
  Page,
  PathStep,
  Removal,
  Post,
  PostStatus,
  Report,
  ReportHistory,
  ReportStatus,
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

export function listAdminUsers(
  ask: Ask,
  /** `stopped`: the last step they took on the way to a first sale. `unanswered`: a buyer waits for them. */
  filter: { role?: UserRole; stopped?: PathStep; joined_days?: string; unanswered?: boolean },
) {
  return apiFetch<Page<AdminUser>>(`/admin/users?${rows(ask, filter)}`);
}

export function listAdminReviews(ask: Ask, filter: { stars?: string; hidden?: string }) {
  return apiFetch<Page<AdminReview>>(`/admin/reviews?${rows(ask, filter)}`);
}

/** Who wrote it reads the reason and the note. */
export function hideReview(reviewId: string, why: Removal) {
  return apiFetch<AdminReview>(`/admin/reviews/${reviewId}/hide`, { method: "POST", body: JSON.stringify(why) });
}

export function showReview(reviewId: string) {
  return apiFetch<AdminReview>(`/admin/reviews/${reviewId}/show`, { method: "POST" });
}

export function getFacebookPosts() {
  return apiFetch<FacebookPostsDone>("/admin/facebook-posts");
}

export function tickFacebookPost(key: string, done: boolean) {
  return apiFetch<FacebookPostsDone>(`/admin/facebook-posts/${key}`, { method: "PUT", body: JSON.stringify({ done }) });
}

export function getAdminSettings() {
  return apiFetch<AdminSettings>("/admin/settings");
}

export function changeSetting(key: string, value: AdminSetting["value"]) {
  return apiFetch<AdminSettings>(`/admin/settings/${key}`, { method: "PUT", body: JSON.stringify({ value }) });
}

export function getAdminHealth() {
  return apiFetch<AdminHealth>("/admin/health");
}

export function getAdminNow() {
  return apiFetch<AdminNow>("/admin/now");
}

export function getAdminVisitors() {
  return apiFetch<AdminVisitors>("/admin/visitors");
}

export function getAdminPath(days?: number) {
  return apiFetch<AdminPath>(`/admin/path${days ? `?days=${days}` : ""}`);
}

export function getAdminPerson(userId: string) {
  return apiFetch<AdminPerson>(`/admin/users/${encodeURIComponent(userId)}`);
}

export function setUserActive(userId: string, isActive: boolean) {
  return apiFetch<AdminUser>(`/admin/users/${userId}/active?is_active=${isActive}`, { method: "PATCH" });
}

/** Grant or revoke moderator/admin. The API refuses a change to your own role
 *  and refuses to demote the last active admin. */
export function limitUser(userId: string, days: number, why: Removal) {
  return apiFetch<AdminUser>(`/admin/users/${userId}/limit`, { method: "POST", body: JSON.stringify({ days, ...why }) });
}

export function endUserLimit(userId: string) {
  return apiFetch<AdminUser>(`/admin/users/${userId}/limit`, { method: "DELETE" });
}

/** Without days until an admin opens the account again, with `setUserActive`. */
export function closeUser(userId: string, days: number | null, why: Removal) {
  return apiFetch<AdminUser>(`/admin/users/${userId}/close`, { method: "POST", body: JSON.stringify({ days, ...why }) });
}

/** For a colleague who lost the phone and the spare codes. */
export function resetSecondStep(userId: string) {
  return apiFetch<AdminUser>(`/admin/users/${userId}/second-step`, { method: "DELETE" });
}

export function setUserRole(userId: string, role: UserRole) {
  return apiFetch<AdminUser>(`/admin/users/${userId}/role`, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });
}

export function listAdminListings(
  ask: Ask,
  /** A category brings its subcategories along. */
  filter: { status?: ListingStatus; promoted?: boolean; category_id?: string; uncategorized?: boolean; mark?: Mark; person_id?: string },
) {
  return apiFetch<Page<Listing>>(`/admin/listings?${rows(ask, filter)}`);
}

/** The owner reads the reason and the note. */
export function removeAdminListing(listingId: string, why: Removal) {
  return apiFetch<Listing>(`/admin/listings/${listingId}/remove`, { method: "POST", body: JSON.stringify(why) });
}

/** Somebody looked at it and it is fine: the site stops marking it. */
export function checkAdminListing(listingId: string) {
  return apiFetch<Listing>(`/admin/listings/${listingId}/checked`, { method: "POST" });
}

export function restoreAdminListing(listingId: string) {
  return apiFetch<Listing>(`/admin/listings/${listingId}/restore`, { method: "POST" });
}

export function listAdminShops(ask: Ask, filter: { shop_type?: string; empty?: boolean } = {}) {
  return apiFetch<Page<Shop>>(`/admin/shops?${rows(ask, filter)}`);
}

export function listShopTypes() {
  return apiFetch<string[]>("/admin/shops/types");
}

/** The owner reads the reason and the note. */
export function removeAdminShop(shopId: string, why: Removal) {
  return apiFetch<Shop>(`/admin/shops/${shopId}/remove`, { method: "POST", body: JSON.stringify(why) });
}

export function restoreAdminShop(shopId: string) {
  return apiFetch<Shop>(`/admin/shops/${shopId}/restore`, { method: "POST" });
}

/** How many decided reports the page asks for at a time. Of the open ones it wants all. */
export const REPORTS = 100;

export function listAdminReports(status?: ReportStatus, offset = 0) {
  const limit = status === "pending" ? 500 : REPORTS;
  return apiFetch<Report[]>(`/admin/reports?${new URLSearchParams({ limit: String(limit), offset: String(offset), ...(status && { status }) })}`);
}

export function getReportHistory(reportId: string) {
  return apiFetch<ReportHistory>(`/admin/reports/${reportId}/history`);
}

export function resolveReport(
  reportId: string,
  action: "dismiss" | "remove" | "warn" | "limit" | "ban",
  /** `all`: the same answer for every open report about this thing. */
  { note, days, all }: { note?: string; days?: number; all?: boolean },
) {
  return apiFetch<Report>(`/admin/reports/${reportId}/resolve`, {
    method: "POST",
    body: JSON.stringify({ action, resolution_note: note || null, days: days ?? null, all_of_target: !!all }),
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
