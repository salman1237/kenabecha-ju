import { notFound } from "next/navigation";
import { cache } from "react";

import { SERVER_API_URL } from "@/lib/site";

/** A page built on the server is open to everyone, robots included. How to reach a person, and the numbers the
 *  university gave them, are for people who are logged in. */
const PERSONAL = new Set(["phone", "whatsapp_number", "email", "student_id", "registration_no"]);
const withoutPersonal = (key: string, value: unknown) => (PERSONAL.has(key) ? null : value);

/** Several parts of a page may ask for the same path. That is one request, thanks to `cache`: Next itself does not
 *  join requests that have a time limit. */
const ask = cache(async (path: string): Promise<{ status: number; data: unknown }> => {
  try {
    const res = await fetch(SERVER_API_URL + path, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    return { status: res.status, data: res.ok ? JSON.parse(await res.text(), withoutPersonal) : null };
  } catch {
    return { status: 0, data: null };
  }
});

/**
 * Public data for a page that is built on the server, or null when the API does not answer: the page then leaves
 * that part out instead of failing. It is asked for as a visitor. What belongs to a person is loaded in the browser,
 * where the session lives.
 */
export async function serverGet<T>(path: string): Promise<T | null> {
  return (await ask(path)).data as T | null;
}

/** For the one thing a page is about. When it does not exist, the visitor gets the "not found" page. */
export async function serverFind<T>(path: string): Promise<T | null> {
  const { status, data } = await ask(path);
  if (status === 404 || status === 422) notFound();
  return data as T | null;
}
