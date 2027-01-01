import type { NextConfig } from "next";

/**
 * Media (listing photos, shop logos/covers, avatars) is served by FastAPI,
 * but next/image's optimizer runs *server-side inside this container* —
 * where `localhost:8000` is the frontend itself, not the backend. Pointing
 * remotePatterns at the browser-facing URL therefore can't work: the
 * optimizer would be fetching from itself.
 *
 * Instead we proxy `/media/*` through Next to the backend's internal
 * address. Images then reference a same-origin relative path, so the
 * optimizer needs no allow-list at all and works in dev and prod alike.
 *
 * `next build` writes this address into the image, so what the container gets
 * later does not count. The Dockerfile sets MEDIA_API_URL for that reason; in
 * development INTERNAL_API_URL comes from docker-compose.yml.
 */
const mediaApiUrl = (
  process.env.MEDIA_API_URL ??
  process.env.INTERNAL_API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:8000"
).replace(/\/$/, "");

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    // Only Google's avatar CDN needs allow-listing — everything else is
    // same-origin via the rewrite below.
    remotePatterns: [new URL("https://lh3.googleusercontent.com/**")],
  },
  // The name of a font file changes with its content (scripts/fonts.py), so a browser may keep it for good.
  async headers() {
    return [
      {
        source: "/fonts/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
  // Short enough to say aloud, and what the bar for Android falls back on (lib/phoneApp.ts). Not permanent: a browser
  // would keep it for ever.
  async redirects() {
    return [{ source: "/app", destination: "https://play.google.com/store/apps/details?id=com.kenabechaju.app", permanent: false }];
  },
  async rewrites() {
    return [
      { source: "/media/:path*", destination: `${mediaApiUrl}/media/:path*` },
      // A browser asks for this by itself when it leaves a page before it has read the icon there. Not a file of this
      // name: Next would add a second icon to every page.
      { source: "/favicon.ico", destination: "/favicon-default.ico" },
    ];
  },
};

export default nextConfig;
