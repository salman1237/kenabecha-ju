import type { User } from "@/types/api";

/** Somebody who came for the first time a few minutes ago. */
export const isNewAccount = (user: User) => Date.now() - new Date(user.created_at).getTime() < 10 * 60_000;
