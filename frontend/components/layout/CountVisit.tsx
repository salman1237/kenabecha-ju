"use client";

import { useEffect } from "react";

import { useAuth } from "@/context/AuthContext";
import { countVisit } from "@/lib/api/visits";

/** Says once for each opened page that somebody is here. The server counts a person once a day, and not the team. */
export function CountVisit() {
  const { isLoading } = useAuth();
  useEffect(() => {
    // Only when it is known who it is: otherwise one person would count with and without their login.
    if (!isLoading) countVisit().catch(() => {});
  }, [isLoading]);
  return null;
}
