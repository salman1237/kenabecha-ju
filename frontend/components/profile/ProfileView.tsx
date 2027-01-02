"use client";

import {
  BadgeCheck,
  Building2,
  ChevronRight,
  GraduationCap,
  Hash,
  IdCard,
  LogIn,
  Mail,
  MessageCircle,
  Package,
  Pencil,
  Phone,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { BlockButton } from "@/components/BlockButton";
import { MoreListings } from "@/components/listings/MoreListings";
import { Review } from "@/components/ratings/Review";
import { ReportButton } from "@/components/ReportButton";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel, SectionHeading } from "@/components/ui/panel";
import { Rate } from "@/components/ui/stars";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { getUserProfile } from "@/lib/api/users";
import { personalListings } from "@/lib/browse";
import { categoryName } from "@/lib/categories";
import { withNext } from "@/lib/next";
import type { Listing, Page, UserProfile } from "@/types/api";

function Fact({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 size-[21px] shrink-0 text-ink2" aria-hidden="true" />
      <div className="min-w-0">
        <dt className="text-sm text-ink2">{label}</dt>
        <dd className="font-[580] wrap-anywhere">{children}</dd>
      </div>
    </div>
  );
}

const plainLink = "underline-offset-4 hover:underline";

export function ProfileView({ first, listings }: { first: UserProfile; listings: Page<Listing> }) {
  const { t, fmt } = useLanguage();
  const { user, isLoading } = useAuth();
  const [full, setFull] = useState<UserProfile | null>(null);
  const userId = user?.id;
  const own = userId === first.id;

  // How to reach somebody is only for people who are logged in, so it is not part of the page the server sends.
  useEffect(() => {
    if (userId) getUserProfile(first.id).then(setFull).catch(() => {});
  }, [userId, first.id]);

  const profile = (user && full) || first;
  const { department, batch, session } = profile;
  const study = [
    department?.name,
    batch !== null && `${t.profile.batch} ${fmt.plainNumber(batch)}`,
    session && `${t.profile.session} ${session}`,
  ].filter(Boolean);

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(300px,390px)_minmax(0,1fr)] lg:gap-14">
      <Panel as="aside" className="min-w-0">
        <UserAvatar name={profile.full_name} avatarUrl={profile.avatar_url} sizes="116px" className="size-[116px] text-[2.625rem]" />
        <h1 className="t-h2 mt-4.5 wrap-break-word">{profile.full_name}</h1>
        {profile.ju_verified && (
          <p className="mt-1 flex items-center gap-1.5 font-semibold text-leaf">
            <BadgeCheck className="size-5" aria-hidden="true" />
            {t.profile.juVerified}
          </p>
        )}
        {profile.bio && <p className="mt-3 wrap-break-word whitespace-pre-line">{profile.bio}</p>}
        <p className="mt-4 flex flex-wrap gap-x-4.5 gap-y-1 text-ink2">
          {profile.average_rating !== null ? (
            <Rate className="text-ink">
              {fmt.rating(profile.average_rating)}
              <span className="font-normal text-ink2">({fmt.count(profile.rating_count, t.counts.ratings)})</span>
            </Rate>
          ) : (
            <span>{t.profile.noRatings}</span>
          )}
          <span>{t.profile.joined.replace("{date}", fmt.date(profile.created_at))}</span>
        </p>
        {own && (
          <ButtonLink href="/dashboard/settings" variant="outline" size="sm" className="mt-4.5">
            <Pencil aria-hidden="true" />
            {t.profile.editProfile}
          </ButtonLink>
        )}

        <hr className="my-5.5 border-line" />
        <h2 className="sr-only">{t.profile.accountDetails}</h2>
        <dl className="grid gap-4">
          {profile.hall && (
            <Fact icon={Building2} label={t.profile.hall}>
              {profile.hall.name}
            </Fact>
          )}
          {study.length > 0 && (
            <Fact icon={GraduationCap} label={t.profile.department}>
              {study.join(", ")}
            </Fact>
          )}
          {profile.phone && (
            <Fact icon={Phone} label={t.profile.phone}>
              <a href={`tel:${profile.phone}`} className={plainLink}>
                {profile.phone}
              </a>
            </Fact>
          )}
          {profile.whatsapp_number && (
            <Fact icon={MessageCircle} label={t.profile.whatsapp}>
              {profile.whatsapp_number}
            </Fact>
          )}
          {profile.email && (
            <Fact icon={Mail} label={t.profile.email}>
              <a href={`mailto:${profile.email}`} className={plainLink}>
                {profile.email}
              </a>
            </Fact>
          )}
          {profile.student_id && (
            <Fact icon={IdCard} label={t.profile.studentId}>
              {profile.student_id}
            </Fact>
          )}
          {profile.registration_no && (
            <Fact icon={Hash} label={t.profile.registrationNo}>
              {profile.registration_no}
            </Fact>
          )}
        </dl>
        {!user && !isLoading && (
          <div className="mt-4.5 grid justify-items-start gap-3">
            <p className="text-ink2">{t.profile.loginForContact.replace("{name}", profile.full_name)}</p>
            <ButtonLink href={withNext("/login", `/profile/${profile.id}`)} variant="outline" size="sm">
              <LogIn aria-hidden="true" />
              {t.auth.login}
            </ButtonLink>
          </div>
        )}
        {own && !profile.profile_complete && (
          <div className="mt-4.5 grid justify-items-start gap-3 rounded-lg bg-pollen-soft p-4">
            <p>{profile.ju_verified ? t.profile.addPhone : t.profile.finishJu}</p>
            <ButtonLink href={withNext("/complete-profile", `/profile/${profile.id}`)} size="sm">
              {profile.ju_verified ? t.auth.phoneAction : t.auth.completeAction}
            </ButtonLink>
          </div>
        )}
        <div className="mt-4 -ml-3.5 flex flex-wrap">
          <ReportButton targetType="user" targetId={profile.id} label={t.profile.reportPerson} />
          <BlockButton id={profile.id} name={profile.full_name} />
        </div>
      </Panel>

      <div className="grid min-w-0 gap-12 md:gap-14">
        <section>
          <SectionHeading
            title={t.profile.onSale}
            action={listings.total > 0 && <p className="text-ink2">{fmt.count(listings.total, t.counts.listings)}</p>}
          />
          {listings.items.length ? (
            <MoreListings first={listings} query={personalListings(profile.id)} />
          ) : (
            <EmptyState icon={Package} title={t.profile.nothingOnSale} />
          )}
        </section>

        {profile.shops.length > 0 && (
          <section>
            <SectionHeading title={t.shops.title} />
            <ul className="grid gap-3.5">
              {profile.shops.map((shop) => (
                <li key={shop.id}>
                  <Link
                    href={`/shops/${shop.slug}`}
                    className="flex items-center gap-4 rounded-[20px] bg-surface p-4 transition-shadow hover:shadow-[inset_0_0_0_1.5px_var(--ctl)] md:gap-[18px] md:px-[22px] md:py-[18px]"
                  >
                    <UserAvatar shop name={shop.shop_name} avatarUrl={shop.logo_url} className="size-14 rounded-[15px] text-2xl md:size-16" />
                    <span className="min-w-0 flex-1">
                      <b className="t-h4 block wrap-break-word">{shop.shop_name}</b>
                      <span className="block text-ink2">
                        {[shop.shop_type && categoryName(shop.shop_type, t), fmt.count(shop.listing_count, t.counts.listings)]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                    </span>
                    {shop.average_rating !== null && <Rate>{fmt.rating(shop.average_rating)}</Rate>}
                    <ChevronRight className="size-[22px] shrink-0" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {profile.recent_ratings.length > 0 && (
          <section>
            <SectionHeading title={t.profile.reviews} />
            <ul className="grid gap-3.5">
              {profile.recent_ratings.map((review) => (
                <li key={review.id} className="rounded-[20px] bg-surface p-5 md:px-[22px]">
                  <Review review={review} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
