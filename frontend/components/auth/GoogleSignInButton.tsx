"use client";

import Script from "next/script";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { loginWithGoogle } from "@/lib/api/auth";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { isNewAccount } from "@/lib/account";
import { withNext } from "@/lib/next";
import type { User } from "@/types/api";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
          }) => void;
          renderButton: (parent: HTMLElement, options: Record<string, string | number>) => void;
        };
      };
    };
    /** What the button on the page of this moment does when Google answers. */
    __googleDone?: { came: (user: User) => void; failed: () => void };
    __googleInitialized?: boolean;
  }
}

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

/** Google draws this button itself and allows no other look. Without a key for Google there is none, and no "or". */
export function GoogleSignIn({
  next,
  onError,
  divider,
  hint,
  below,
}: {
  next: string;
  onError: (message: string) => void;
  /** The word on the line between Google and the form. */
  divider: string;
  hint?: string;
  /** Something longer than a hint, such as the terms. */
  below?: React.ReactNode;
}) {
  const { locale, t } = useLanguage();
  const { setUser } = useAuth();
  const { resolvedTheme } = useTheme();
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  // The GIS script tag persists across client-side navigations (next/script dedupes by
  // src), so on a second mount it's often already loaded by the time this component
  // mounts — check directly rather than only waiting for a load event.
  const [scriptReady, setScriptReady] = useState(
    () => typeof window !== "undefined" && Boolean(window.google?.accounts?.id)
  );

  // Poll for the SDK instead of trusting next/script's onReady.
  //
  // Reaching /login by client-side navigation (home -> "Log In") loaded
  // gsi/client but never fired onReady, so scriptReady stayed false, the render
  // effect never ran, and gsi/button was never even requested — the button was
  // simply absent until a full page load. Landing on /login directly worked,
  // which is what made it look intermittent.
  //
  // onReady is kept below as the fast path; this is the guarantee. Polling ends
  // as soon as the SDK appears, and gives up after ~10s so a blocked or failed
  // script does not leave an interval running for the life of the page.
  useEffect(() => {
    if (scriptReady) return;
    const started = Date.now();
    const id = setInterval(() => {
      if (window.google?.accounts?.id) {
        setScriptReady(true);
        clearInterval(id);
      } else if (Date.now() - started > 10_000) {
        clearInterval(id);
      }
    }, 100);
    return () => clearInterval(id);
  }, [scriptReady]);

  useEffect(() => {
    window.__googleDone = {
      came: (user) => {
        setUser(user);
        // Somebody new says the little that is missing right away. Later it is asked when they want to sell.
        router.push(isNewAccount(user) && !user.profile_complete ? withNext("/complete-profile", next) : next);
      },
      failed: () => onError(t.auth.googleFailed),
    };
  });

  useEffect(() => {
    if (!scriptReady || !GOOGLE_CLIENT_ID || !containerRef.current || !window.google) return;

    // Re-initializing on every mount (e.g. toggling between /login and /signup) breaks
    // every renderButton() call after the first — initialize once per tab, guarded on
    // `window` rather than a module-level variable since Next's per-route chunking can
    // give each page its own module scope despite sharing the same window.google. The
    // callback reads `window.__googleDone`, so it always uses whichever mount's next/handlers
    // are current, regardless of which one actually ran initialize().
    if (!window.__googleInitialized) {
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response) => {
          try {
            const user = await loginWithGoogle(response.credential);
            window.__googleDone?.came(user);
          } catch {
            window.__googleDone?.failed();
          }
        },
      });
      window.__googleInitialized = true;
    }

    const container = containerRef.current;
    container.innerHTML = "";

    // Google's renderButton() isn't safe to call twice back-to-back on the same
    // container — confirmed by testing that it silently produces an empty container
    // when that happens. React 19/Next dev Strict Mode double-invokes every effect
    // (mount -> cleanup -> mount) to surface exactly this kind of non-idempotent side
    // effect; deferring the actual call by a tick lets the phantom invocation's cleanup
    // cancel it before it ever calls Google's SDK, leaving only the real mount's call.
    const timer = setTimeout(() => {
      window.google!.accounts.id.renderButton(container, {
        theme: resolvedTheme === "dark" ? "filled_black" : "outline",
        size: "large",
        shape: "rectangular",
        text: "continue_with",
        locale,
        // Google allows 400 px at most.
        width: Math.min(container.offsetWidth, 400),
      });
    }, 0);

    return () => clearTimeout(timer);
  }, [scriptReady, resolvedTheme, locale]);

  if (!GOOGLE_CLIENT_ID) return null;

  return (
    <>
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onReady={() => setScriptReady(true)}
      />
      <div ref={containerRef} className="flex min-h-11 justify-center" />
      {hint && <p className="mt-2.5 text-center text-sm text-ink2">{hint}</p>}
      {below}
      <p className="my-[22px] flex items-center gap-3.5 text-ink2 before:flex-1 before:border-t before:border-line after:flex-1 after:border-t after:border-line">
        {divider}
      </p>
    </>
  );
}
