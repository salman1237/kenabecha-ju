import type { Metadata } from "next";

import { ProfileView } from "@/components/profile/ProfileView";
import { PageFailed } from "@/components/ui/PageFailed";
import { serverFind, serverGet } from "@/lib/api/server";
import { PAGE_SIZE, personalListings } from "@/lib/browse";
import { getTexts } from "@/lib/i18n/server";
import type { Listing, Page, UserProfile } from "@/types/api";

type Props = { params: Promise<{ id: string }> };

const find = async (params: Props["params"]) =>
  serverFind<UserProfile>(`/users/${encodeURIComponent((await params).id)}`);

/** People are not for search engines: their name leads to their number and their hall. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await find(params))?.full_name, robots: { index: false, follow: true } };
}

export default async function ProfilePage({ params }: Props) {
  const [{ t }, profile] = await Promise.all([getTexts(), find(params)]);
  const listings =
    profile && (await serverGet<Page<Listing>>(`/listings?${personalListings(profile.id)}&limit=${PAGE_SIZE}`));
  return (
    <div className="wrap pt-6 pb-16 md:pt-11 md:pb-24">
      {profile ? (
        <ProfileView
          key={profile.id}
          first={profile}
          listings={listings ?? { items: [], total: 0, limit: PAGE_SIZE, offset: 0 }}
        />
      ) : (
        <PageFailed title={t.profile.failed} />
      )}
    </div>
  );
}
