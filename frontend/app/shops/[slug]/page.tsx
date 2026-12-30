import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ShopView } from "@/components/shops/ShopView";
import { PageFailed } from "@/components/ui/PageFailed";
import { serverFind, serverGet } from "@/lib/api/server";
import { PAGE_SIZE, shopListings } from "@/lib/browse";
import { getTexts } from "@/lib/i18n/server";
import { absoluteUrl, shareImage } from "@/lib/site";
import type { Listing, Page, Post, Rating, Shop, ShopStats } from "@/types/api";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const find = async (params: Props["params"]) => {
  const slug = encodeURIComponent((await params).slug);
  return { slug, shop: await serverFind<Shop>(`/shops/${slug}`) };
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ t }, { slug, shop }] = await Promise.all([getTexts(), find(params)]);
  if (!shop) return { robots: { index: false, follow: false } };
  const url = absoluteUrl(`/shops/${shop.slug}`);
  const description = (shop.description || t.shops.lead).replace(/\s+/g, " ").slice(0, 200);
  const images = shareImage(shop.cover_url ?? shop.logo_url, shop.shop_name);
  return {
    title: shop.shop_name,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", title: shop.shop_name, description, url, images },
  };
}

export default async function ShopPage({ params, searchParams }: Props) {
  const [{ t }, { slug, shop }] = await Promise.all([getTexts(), find(params)]);
  if (!shop)
    return (
      <div className="wrap py-10">
        <PageFailed title={t.shops.failed} />
      </div>
    );
  // A link from before the shop got its new name. Not permanent: browsers would keep that, and the old name may come back.
  if (slug !== shop.slug) {
    const query = Object.entries(await searchParams).flatMap(([key, value]) => [value ?? []].flat().map((v) => [key, v]));
    redirect(`/shops/${shop.slug}${query.length ? `?${new URLSearchParams(query)}` : ""}`);
  }
  const [stats, listings, posts, reviews] = await Promise.all([
    serverGet<ShopStats>(`/shops/${slug}/stats`),
    serverGet<Page<Listing>>(`/listings?${shopListings(shop.id)}&limit=${PAGE_SIZE}`),
    serverGet<Post[]>(`/posts/shop/${shop.id}`),
    serverGet<Rating[]>(`/shops/${slug}/reviews`),
  ]);
  return (
    <ShopView
      key={shop.id}
      shop={shop}
      listings={listings ?? { items: [], total: 0, limit: PAGE_SIZE, offset: 0 }}
      first={{ stats, posts: posts ?? [], reviews: reviews ?? [] }}
    />
  );
}
