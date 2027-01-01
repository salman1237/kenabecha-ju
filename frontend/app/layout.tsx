import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { preload } from "react-dom";

import "./globals.css";
import { AnnouncementBanner } from "@/components/layout/AnnouncementBanner";
import { AppBar } from "@/components/layout/AppBar";
import { CountVisit } from "@/components/layout/CountVisit";
import { AssistantWidget } from "@/components/assistant/AssistantWidget";
import { Footer } from "@/components/layout/Footer";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { Navbar } from "@/components/layout/Navbar";
import { PageTransition } from "@/components/layout/PageTransition";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/context/AuthContext";
import { LanguageProvider } from "@/context/LanguageContext";
import { NavigationProvider } from "@/context/NavigationContext";
import { SkipLinkLabel } from "@/components/layout/SkipLinkLabel";
import { serverGet } from "@/lib/api/server";
import type { Locale } from "@/lib/i18n/config";
import { getLocale } from "@/lib/i18n/server";
import { FALLBACK_NAVIGATION } from "@/lib/navigation";
import { APP_BAR_COOKIE, appBarLink } from "@/lib/phoneApp";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import type { Navigation } from "@/types/api";

/** The files of the font that the first words of a page need (app/fonts.css). The others load when a letter asks for them. */
function preloadFont(locale: Locale) {
  const files = ["anek-latin-v1", ...(locale === "bn" ? ["anek-bangla-v1", "anek-bangla-digits-v1"] : [])];
  for (const file of files)
    preload(`/fonts/${file}.woff2`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
}

/** The menus and texts that the admin keeps. Without the API the page still gets the ones it ships with. */
const loadNavigation = async () => (await serverGet<Navigation>("/navigation")) ?? FALLBACK_NAVIGATION;

export async function generateMetadata(): Promise<Metadata> {
  const { site_info } = await loadNavigation();

  return {
    // metadataBase makes every relative OG/canonical URL below resolve to an
    // absolute one. Without it Next warns and social crawlers, which never
    // resolve relative URLs, silently get nothing.
    metadataBase: new URL(SITE_URL),
    title: {
      default: `${SITE_NAME} — Jahangirnagar University Marketplace`,
      // Pages set only their own title; this supplies the suffix.
      template: `%s — ${SITE_NAME}`,
    },
    description: SITE_DESCRIPTION,
    applicationName: SITE_NAME,
    keywords: [
      "Jahangirnagar University",
      "JU marketplace",
      "student marketplace",
      "buy and sell",
      "campus shop",
      "textbooks",
      "জাহাঙ্গীরনগর বিশ্ববিদ্যালয়",
    ],
    // Exactly one icon source, never both: app/favicon.ico is a reserved
    // Next.js filename that gets auto-injected as an extra <link rel="icon">
    // whenever it exists, so a real file there would keep competing with
    // this one for which icon the tab actually shows (the static one won
    // in practice). The un-reserved filename opts out of that, so the
    // logo — or this default when none is configured — is unambiguous.
    icons: {
      icon: site_info.logo_url ?? "/icon.svg",
      shortcut: site_info.logo_url ?? "/favicon-default.ico",
      apple: site_info.logo_url ?? "/apple-icon.png",
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: `${SITE_NAME} — Jahangirnagar University Marketplace`,
      description: SITE_DESCRIPTION,
      url: "/",
      locale: "en_US",
      alternateLocale: ["bn_BD"],
    },
    twitter: {
      card: "summary_large_image",
      title: `${SITE_NAME} — Jahangirnagar University Marketplace`,
      description: SITE_DESCRIPTION,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, "max-image-preview": "large" },
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Known on the server, so the first paint is already in the right language.
  const locale = await getLocale();
  preloadFont(locale);
  const navigation = await loadNavigation();
  const appBar = (await cookies()).has(APP_BAR_COOKIE) ? null : appBarLink((await headers()).get("user-agent") ?? "");

  return (
    <html lang={locale} data-scroll-behavior="smooth" suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col antialiased">
        <ThemeProvider>
          <LanguageProvider initialLocale={locale}>
            <NavigationProvider navigation={navigation}>
              <AuthProvider>
                <a
                  href="#main-content"
                  className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-ink focus:px-5 focus:py-3 focus:font-semibold focus:text-page"
                >
                  <SkipLinkLabel />
                </a>
                <AppBar link={appBar} />
                <AnnouncementBanner />
                <Navbar />
                <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
                  <PageTransition>{children}</PageTransition>
                </main>
                <Footer />
                <MobileBottomNav />
                <Toaster />
                <AssistantWidget />
                <CountVisit />
              </AuthProvider>
            </NavigationProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
