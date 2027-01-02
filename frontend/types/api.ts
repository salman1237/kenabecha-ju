export interface Hall {
  id: string;
  name: string;
}

export interface Department {
  id: string;
  name: string;
  faculty: string;
}

export interface SessionOption {
  session: string;
  batch: number;
}

/** Moderators can act on reports and remove content; only admins can manage
 *  users, grant roles, or edit site content. */
export type UserRole = "user" | "moderator" | "admin";

/** What a registration number of JU says. */
export interface RegistrationInfo {
  session: string | null;
  batch: number | null;
  department_id: string | null;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  phone: string | null;
  whatsapp_number: string | null;
  bio: string | null;
  student_id: string | null;
  registration_no: string | null;
  hall: Hall | null;
  department: Department | null;
  session: string | null;
  batch: number | null;
  role: UserRole;
  auth_provider: "local" | "google";
  is_verified: boolean;
  /** They may sell: a phone number, and who they are at JU. */
  profile_complete: boolean;
  /** The badge: their email is one that JU gave them. */
  ju_verified: boolean;
  /** False for somebody who only ever came in with Google. */
  has_password: boolean;
  created_at: string;
}

export interface Shop {
  id: string;
  owner_id: string;
  shop_name: string;
  slug: string;
  description: string | null;
  shop_type: string | null;
  logo_url: string | null;
  cover_url: string | null;
  created_at: string;
  is_active: boolean;
  listing_count: number;
  follower_count: number;
  /** Photos of its first goods. Only the public list of shops fills it. */
  preview_images: string[];
  /** Only in the public list of shops, and null there for a visitor. */
  is_following: boolean | null;
  average_rating: number | null;
  rating_count: number;
  /** Only in the admin panel: staff removed it, and not its owner. */
  can_restore: boolean;
}

export interface ShopStats {
  active_listings: number;
  sold_count: number;
  followers: number;
  review_count: number;
  average_rating: number | null;
  /** null when the viewer is anonymous — distinct from false (not following). */
  is_following: boolean | null;
  /** Null for anonymous viewers and when nothing is currently rateable. */
  rateable_listing: { id: string; title: string } | null;
}

export interface ShopCollaborator {
  id: string;
  shop_id: string;
  user_id: string;
  status: "pending" | "accepted" | "declined";
  created_at: string;
  responded_at: string | null;
  user_full_name: string;
  user_email: string;
  user_avatar_url: string | null;
}

/** A pending invite as seen by the invited user — shop context, not the
 *  shop's full management data, since this person isn't a member yet. */
export interface ShopInvite {
  id: string;
  shop_id: string;
  shop_name: string;
  shop_slug: string;
  shop_logo_url: string | null;
  invited_by_name: string;
  created_at: string;
}

export interface Tag {
  id: string;
  name: string;
  usage_count: number;
}

export interface CategoryRef {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
}

export interface CategoryChild extends CategoryRef {
  listing_count: number;
  is_active: boolean;
}

export interface Category extends CategoryChild {
  children: CategoryChild[];
}

/** The flat shape the admin screen manages. `listing_count` here covers every
 *  listing, not only the browsable ones, because it is what decides whether a
 *  category can safely be deleted. */
export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  parent_id: string | null;
  sort_order: number;
  is_active: boolean;
  listing_count: number;
}

export interface ListingImage {
  id: string;
  image_url: string;
  sort_order: number;
}

export interface ListingVariant {
  id: string;
  name: string;
  price: string;
  unit: string | null;
  is_available: boolean;
  sort_order: number;
}

export type PriceType = "fixed" | "negotiable" | "free";
export type Condition = "new" | "used_like_new" | "used_good" | "used_fair";
export type ListingStatus = "active" | "sold" | "out_of_stock" | "removed" | "expired" | "paused";
export type FulfillmentType = "pickup" | "delivery" | "both";

export interface Listing {
  id: string;
  title: string;
  description: string;
  price: string | null;
  price_type: PriceType;
  unit: string | null;
  condition: Condition;
  status: ListingStatus;
  // Manual display order within one shop's inventory — meaningless (always
  // its default) for personal listings, which have nothing to reorder
  // against.
  sort_order: number;
  is_top: boolean;
  view_count: number;
  featured_until: string | null;
  expires_at: string | null;
  // Server-computed: whether featured_until is still in the future. Trusting
  // this instead of comparing dates client-side keeps every surface agreeing
  // on the cutoff even when a device clock is wrong.
  is_featured: boolean;
  fulfillment_type: FulfillmentType;
  pickup_address: string | null;
  created_at: string;
  seller: { id: string; full_name: string; avatar_url: string | null; phone: string | null; whatsapp_number: string | null; is_deleted: boolean };
  shop: { id: string; shop_name: string; slug: string; logo_url: string | null } | null;
  category: CategoryRef | null;
  // Set instead of category, when the seller picked "Other" and typed a
  // name that isn't in the curated list. Never set alongside category.
  custom_category: string | null;
  images: ListingImage[];
  variants: ListingVariant[];
  tags: Tag[];
  // Both default to their "not applicable" value and are only ever actually
  // populated by the endpoints that can afford the extra query — the single
  // listing detail page sets the former, "my listings" sets the latter.
  // null (not false) for a signed-out visitor, so the button can prompt a
  // login rather than render a misleading "not requested" state.
  has_pending_restock_request?: boolean | null;
  restock_request_count?: number;
  // Only the single listing detail page populates this — true for the
  // literal seller, or anyone with management access to the listing's shop
  // (owner or accepted collaborator). Defaults to false elsewhere.
  can_manage?: boolean;
  /** Only in the admin panel: staff removed it, and not its seller. */
  can_restore?: boolean;
  /** Only in the admin panel: what the site finds wrong about it. */
  marks?: Mark[];
}

export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface ChatUser {
  id: string;
  full_name: string;
  avatar_url: string | null;
  phone: string | null;
  whatsapp_number: string | null;
  /** They deleted their account: nothing to open, nobody to write to. */
  is_deleted: boolean;
}

export interface ConversationListing {
  id: string;
  title: string;
  price: string | null;
  price_type: PriceType;
  unit: string | null;
  status: ListingStatus;
  image_url: string | null;
}

export interface BlockedUser {
  id: string;
  full_name: string;
  avatar_url: string | null;
}

export interface Conversation {
  id: string;
  listing: ConversationListing;
  shop: { id: string; shop_name: string; slug: string; logo_url: string | null } | null;
  counterparty: ChatUser;
  is_seller: boolean;
  last_message_preview: string | null;
  /** From our side of the chat: us, or anybody on the team of the shop. */
  last_message_is_mine: boolean | null;
  last_message_at: string | null;
  unread_count: number;
  created_at: string;
  /** One of the two blocked the other. Null in the list of all chats, which does not look. */
  blocked: boolean | null;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  image_url: string | null;
  audio_url: string | null;
  audio_seconds: number | null;
  /** What this message answers. */
  reply_to: QuotedMessage | null;
  created_at: string;
  read_at: string | null;
}

export type QuotedMessage = Pick<Message, "id" | "sender_id" | "content" | "image_url" | "audio_url">;

export interface Rating {
  id: string;
  listing_id: string;
  stars: number;
  review_text: string | null;
  created_at: string;
  rater: ChatUser;
}

export interface SellerReviews {
  target_type: "shop" | "user";
  target_name: string;
  target_url: string;
  average_rating: number | null;
  rating_count: number;
  /** Star value → count. Always has all five keys, zero-filled. */
  breakdown: Record<string, number>;
  reviews: Rating[];
}

export interface RatingEligibility {
  can_rate: boolean;
  reason: string | null;
}

export interface UserProfile {
  id: string;
  full_name: string;
  avatar_url: string | null;
  /** Null, like the numbers below, in what the server puts into a page. See `lib/api/server.ts`. */
  email: string | null;
  phone: string | null;
  whatsapp_number: string | null;
  student_id: string | null;
  registration_no: string | null;
  hall: Hall | null;
  session: string | null;
  bio: string | null;
  department: Department | null;
  batch: number | null;
  /** They may sell: a phone number, and who they are at JU. */
  profile_complete: boolean;
  /** The badge: their email is one that JU gave them. */
  ju_verified: boolean;
  created_at: string;
  average_rating: number | null;
  rating_count: number;
  recent_ratings: Rating[];
  shops: Shop[];
}

export interface DashboardStats {
  active_listings: number;
  sold_listings: number;
  shops: number;
  unread_messages: number;
  conversations: number;
  saved_count: number;
  average_rating: number | null;
  rating_count: number;
}

export interface ActivityPoint {
  date: string;
  count: number;
}

export interface PublicStats {
  total_users: number;
  total_shops: number;
  total_active_listings: number;
  total_ratings: number;
}

export interface PublicReview {
  id: string;
  stars: number;
  review_text: string;
  created_at: string;
  rater: { id: string; full_name: string; avatar_url: string | null; is_deleted: boolean };
  target_name: string;
  target_url: string;
  listing_title: string;
}

export type ReportTargetType = "listing" | "shop" | "user";
export type ReportReason =
  | "spam"
  | "scam_fraud"
  | "inappropriate_content"
  | "counterfeit"
  | "harassment"
  | "other";
export type ReportStatus =
  | "pending"
  | "resolved_dismissed"
  | "resolved_removed"
  | "resolved_warned"
  | "resolved_banned"
  | "resolved_limited";

export interface Report {
  id: string;
  reporter: ChatUser;
  target_type: ReportTargetType;
  target_id: string;
  target_label: string;
  reason_code: ReportReason;
  note: string | null;
  status: ReportStatus;
  resolved_by: ChatUser | null;
  resolved_at: string | null;
  resolution_note: string | null;
  created_at: string;
}

export interface AdminUser {
  id: string;
  email: string;
  full_name: string;
  student_id: string | null;
  role: UserRole;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
}

/** Why staff take something down. */
export type Removal = { reason: ReportReason; note: string };

export interface AdminReview {
  id: string;
  listing_id: string;
  listing_title: string;
  stars: number;
  review_text: string | null;
  created_at: string;
  rater: { id: string; full_name: string; is_deleted: boolean };
  /** The shop or the person it is about. */
  about: string;
  about_user_id: string;
  hidden_at: string | null;
}

/** What happened with the person behind a report before. */
export interface ReportHistory {
  person_id: string;
  person_name: string;
  joined: string;
  is_active: boolean;
  limited: boolean;
  /** Other reports about the same thing, open and decided. */
  same_target: Report[];
  /** About other things of theirs. */
  others: Report[];
  record: Pick<AuditLogEntry, "id" | "action" | "target_label" | "detail" | "created_at">[];
}

export interface AdminHealth {
  parts: { name: string; ok: boolean; facts: Record<string, number>; since: string | null }[];
  /** The last requests that broke, without ids. */
  errors: string[];
  looked_at: string | null;
  email_ready: boolean;
  push_ready: boolean;
}

/** What was posted on the Facebook page. */
export interface FacebookPostsDone {
  done: { key: string; at: string }[];
}

export interface AdminSetting {
  key: string;
  value: number | boolean | string;
  default: number | boolean | string;
  low: number;
  high: number;
}

export interface AdminSettings {
  settings: AdminSetting[];
  history: { id: string; key: string; before: AdminSetting["value"]; after: AdminSetting["value"]; at: string; by: string }[];
}

/** What the site finds wrong about a listing. */
export type Mark = "watched" | "double" | "no_category" | "no_photo";

/** The code from the phone before the admin panel opens. */
export interface SecondStep {
  on: boolean;
  /** On, and this login has not given the code yet. */
  needed: boolean;
  since: string | null;
  spare_left: number;
}

export interface SecondStepStart {
  secret: string;
  address: string;
  /** The QR code, row by row: "1" is dark. */
  picture: string[];
}

type TodayNumber = { now: number; /** Yesterday until the same time of day. */ before: number };
type Waiting = { count: number; since: string | null };

/** What is going on right now, for the Overview. */
export interface AdminNow {
  at: string;
  online_count: number;
  online: { id: string; full_name: string; avatar_url: string | null }[];
  today: Record<"signups" | "listings" | "shops" | "chats" | "messages" | "views" | "visitors" | "lookers", TodayNumber>;
  waiting: Record<"reports" | "posts" | "unanswered" | "no_category" | "doubles" | "watched" | "no_photo" | "empty_shops" | "broken", Waiting>;
  latest: {
    kind: "signup" | "listing" | "shop" | "post" | "report" | "review";
    at: string;
    id: string;
    label: string;
    by: string | null;
    slug: string | null;
  }[];
}

type VisitorNumbers = Record<"today" | "week" | "month" | "all", number>;

/** People, not pages: who came on three days is one person in every number but the daily ones. */
export interface AdminVisitors {
  /** The first day on which visitors of the site were counted. */
  since: string | null;
  site: VisitorNumbers;
  listings: VisitorNumbers;
  /** Both together and everybody who signed up, each one once. */
  people: VisitorNumbers;
  /** The day of the oldest trace of anybody. */
  people_since: string | null;
  series: { date: string; site: number; listings: number; people: number }[];
}

/** The way from signing up to a first sale, in order. */
export type PathStep = "signed_up" | "confirmed" | "details" | "listed" | "asked" | "sold";

export interface AdminPath {
  days: number | null;
  steps: { step: PathStep; reached: number; stopped: number }[];
  /** Nothing listed, but they wrote to a seller: they came to buy. */
  buyers: number;
}

/** Everything about one person, for admins. The lists hold the newest 20, the counts all. */
export interface AdminPerson {
  user: AdminUser & {
    avatar_url: string | null;
    auth_provider: "local" | "google";
    hall: Hall | null;
    department: Department | null;
    session: string | null;
    batch: number | null;
    limited_until: string | null;
    /** Null for a closed account means until an admin opens it. */
    closed_until: string | null;
    /** Since when the admin panel asks them for a code from their phone. */
    second_on_at: string | null;
  };
  /** They cannot sell or write right now. */
  limited: boolean;
  /** JU details that are not filled in. With one missing they cannot sell. */
  missing: ("phone" | "student_id" | "registration_no" | "hall" | "department" | "session" | "batch")[];
  online: boolean;
  /** Right to about 15 minutes. */
  last_seen_at: string | null;
  average_rating: number | null;
  rating_count: number;
  counts: {
    listings: number;
    active_listings: number;
    sold_listings: number;
    shops: number;
    chats_as_seller: number;
    chats_as_buyer: number;
    unanswered: number;
    messages_sent: number;
    reports_about: number;
    reports_made: number;
  };
  listings: Listing[];
  shops: Shop[];
  reports_about: Report[];
  reports_made: Report[];
  ratings: Rating[];
  record: AuditLogEntry[];
}

export type NotificationType =
  | "new_message"
  | "new_rating"
  | "listing_reported"
  | "listing_removed"
  | "shop_reported"
  | "shop_removed"
  | "restock_available"
  | "shop_new_post"
  | "post_rejected"
  | "shop_collaborator_invite"
  | "shop_collaborator_responded"
  | "warning"
  | "announcement"
  | "restored";

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  link_url: string | null;
  /** Only what an admin wrote to people has these three. */
  title_bn: string | null;
  body_bn: string | null;
  image_url: string | null;
  is_read: boolean;
  created_at: string;
}

export type BroadcastAudience = "everybody" | "shop_owners" | "sellers" | "nothing_listed" | "no_details" | "away" | "person";

/** A message that an admin sent to many people at once. */
export interface Broadcast {
  id: string;
  created_at: string;
  audience: BroadcastAudience;
  person_email: string | null;
  sender_email: string | null;
  title_en: string;
  title_bn: string;
  body_en: string;
  body_bn: string;
  image_url: string | null;
  link_url: string | null;
  link_label: string | null;
  people: number;
  phones: number;
  /** How many phones Google took it for. */
  delivered: number;
  state: "waiting" | "sending" | "sent" | "stopped" | "skipped";
  link_kind: "shop" | "listing" | "post" | null;
  link_id: string | null;
  /** The site wrote it by itself, about a new shop or post. */
  automatic: boolean;
  /** Null: it went out at once. */
  send_at: string | null;
  /** Null: it still waits. */
  started_at: string | null;
  skipped: "link_gone" | "person_gone" | "sender_gone" | "too_late" | null;
  /** People, and phones without a login, that opened it. */
  opened: number;
}

export interface BroadcastReach {
  people: number;
  phones: number;
  /** Of these phones, the ones where nobody is logged in. */
  visitors: number;
}

export interface NotificationList {
  items: Notification[];
  unread_count: number;
}



export interface AuditLogEntry {
  id: string;
  /** Snapshotted when written, so the entry still names the actor after the
   *  account is renamed or deleted. */
  actor_email: string;
  actor_role: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  target_label: string | null;
  detail: Record<string, unknown> | null;
  created_at: string;
}


export type SectionType =
  | "hero"
  | "stats"
  | "top_products"
  | "latest_listings"
  | "featured_shops"
  | "categories"
  | "how_it_works"
  | "reviews"
  | "cta"
  | "newsletter"
  | "phone_app";

export interface PageSection {
  id: string;
  key: string;
  section_type: SectionType;
  sort_order: number;
  is_active: boolean;
  /** Per-locale copy overrides and per-type options. Empty means "use the
   *  bundled defaults". */
  settings: Record<string, unknown>;
  updated_at: string;
}


export type NavLocation = "navbar" | "footer";
export type NavVisibility = "always" | "signed_in" | "signed_out";

export interface NavLink {
  id: string;
  /** The bundled translation to fall back to; null for admin-created links. */
  translation_key: string | null;
  /** Per-locale override, e.g. {"en": "...", "bn": "..."}. */
  label: Record<string, unknown>;
  href: string;
  icon: string | null;
  sort_order: number;
  is_active: boolean;
  visibility: NavVisibility;
}

export interface NavMenu {
  id: string;
  key: string;
  location: NavLocation;
  translation_key: string | null;
  label: Record<string, unknown>;
  sort_order: number;
  is_active: boolean;
  links: NavLink[];
}

/** Admin-editable branding/contact — logo, contact email, WhatsApp, social
 *  links. Every field is nullable/empty by default, so an unconfigured site
 *  still renders the hard-coded fallbacks in Navbar/Footer. */
export interface SiteInfo {
  logo_url: string | null;
  contact_email: string | null;
  whatsapp_number: string | null;
  social_links: Record<string, string>;
  /** A phone app older than this only offers the update. Null: every version works. */
  app_min_version: string | null;
  app_update_url: string | null;
}

export interface Navigation {
  menus: NavMenu[];
  navbar_controls: Record<string, boolean>;
  /** From Admin, Settings. */
  limits: { listing_photos: number; featured_days: number; broadcasts_a_day: number };
  /** The site-wide banner, when one is live. Null is the normal case. */
  announcement?: Announcement | null;
  site_info: SiteInfo;
}


export interface DailyPoint {
  date: string;
  signups: number;
  listings: number;
  messages: number;
}

export interface TopListing {
  id: string;
  title: string;
  view_count: number;
}

/** Each headline count paired with how many arrived inside the window. */
export interface DashboardTotals {
  total_users: number;
  new_users: number;
  total_shops: number;
  new_shops: number;
  total_active_listings: number;
  new_listings: number;
  total_messages: number;
  new_messages: number;
  pending_reports: number;
}

export interface AdminDashboard {
  days: number;
  totals: DashboardTotals;
  series: DailyPoint[];
  top_listings: TopListing[];
}

/** Per-item outcome: items are independent, so a partial run is reported
 *  rather than hidden behind a single error. */
export interface BulkResult {
  succeeded: string[];
  failed: { id: string; reason: string; code?: string }[];
}

export type AnnouncementVariant = "info" | "warning" | "critical";

export interface Announcement {
  message: Record<string, unknown>;
  variant: AnnouncementVariant;
  dismissible: boolean;
  /** Bumped when the wording changes, so a dismissal applies to one
   *  announcement rather than silencing every future one. */
  version: number;
}

export interface AdminAnnouncement extends Announcement {
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
}

export interface AssistantSettings {
  enabled: boolean;
  system_prompt: string;
}

export type PostStatus = "pending" | "published" | "rejected";

export interface PostImage {
  id: string;
  image_url: string;
  sort_order: number;
}

export interface Post {
  id: string;
  shop: { id: string; shop_name: string; slug: string; logo_url: string | null };
  title: string;
  description_html: string;
  slug: string;
  status: PostStatus;
  rejection_reason: string | null;
  images: PostImage[];
  listings: Listing[];
  created_at: string;
  updated_at: string;
  published_at: string | null;
}
