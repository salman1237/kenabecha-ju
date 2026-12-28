import type { MetadataRoute } from "next";

import { serverGet } from "@/lib/api/server";
import { absoluteUrl } from "@/lib/site";

/**
 * Generated per request, never at build time.
 *
 * This route calls the API. With the default static/ISR behaviour Next tries
 * to prerender it during `next build`, and inside a Docker build there is no
 * backend to reach — the fetch hangs until Next's 60s export timeout, retries
 * three times, and fails the whole image build. That is exactly what happened
 * on the first production deploy: the frontend image never got built, so
 * Traefik had no container to route to and served a 404.
 *
 * A sitemap should reflect current listings anyway, so per-request is also
 * the more correct behaviour.
 */
export const dynamic = "force-dynamic";

type SitemapListing = { id: string; updated_at?: string; created_at: string };
type SitemapShop = { slug: string; updated_at?: string; created_at: string };

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/listings"), changeFrequency: "hourly", priority: 0.9 },
    { url: absoluteUrl("/shops"), changeFrequency: "daily", priority: 0.7 },
    { url: absoluteUrl("/login"), changeFrequency: "yearly", priority: 0.3 },
    { url: absoluteUrl("/signup"), changeFrequency: "yearly", priority: 0.3 },
    { url: absoluteUrl("/terms"), changeFrequency: "yearly", priority: 0.2 },
    { url: absoluteUrl("/privacy"), changeFrequency: "yearly", priority: 0.2 },
  ];

  // Only what can be bought belongs here. Without the API the sitemap is short, but valid: a crawler takes an error
  // for a broken site.
  const listings = await serverGet<{ items: SitemapListing[] }>("/listings?limit=100&sort=newest");
  const shops = await serverGet<SitemapShop[]>("/shops?limit=100");

  return [
    ...staticRoutes,
    ...(listings?.items ?? []).map((l) => ({
      url: absoluteUrl(`/listings/${l.id}`),
      lastModified: new Date(l.updated_at ?? l.created_at),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...(shops ?? []).map((s) => ({
      url: absoluteUrl(`/shops/${s.slug}`),
      lastModified: new Date(s.updated_at ?? s.created_at),
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
}
