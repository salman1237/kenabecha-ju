"use client";

import { useMediaQuery } from "@/hooks/useMediaQuery";

import "./globals.css";

/**
 * The last net, for a failure in the root layout itself. It replaces that layout, so there is no language, no theme
 * choice and no menu here: English only, and the colours follow the device.
 */
export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  const dark = useMediaQuery("(prefers-color-scheme: dark)");
  return (
    <html lang="en" className={dark ? "dark" : undefined}>
      <body className="grid min-h-dvh place-items-center p-6 text-center">
        <main className="grid max-w-md justify-items-center">
          <h1 className="t-h1">The app failed to load</h1>
          <p className="t-lead mt-2.5">Check your connection, then reload the page.</p>
          {error.digest && (
            <p className="mt-3 text-ink2">
              If you tell us about it, give this code:{" "}
              <code className="rounded-sm bg-sunk px-2 py-1 font-mono text-sm text-ink">{error.digest}</code>
            </p>
          )}
          <button
            onClick={() => unstable_retry()}
            className="mt-7 inline-flex min-h-[50px] items-center rounded-lg bg-flower px-5 pt-0.5 font-semibold text-on-flower transition-colors hover:bg-press"
          >
            Reload
          </button>
        </main>
      </body>
    </html>
  );
}
