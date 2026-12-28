"use client";

import { useAuth } from "@/context/AuthContext";

/** For visitors only. It is there until the session is known, so that search engines see it too. */
export function SignedOut({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  return user ? null : children;
}
