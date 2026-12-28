import type { Translations } from "@/messages/en";

/** Somebody who deleted their account has no name any more, only this. */
export const personName = (person: { full_name: string; is_deleted: boolean }, t: Translations) =>
  person.is_deleted ? t.common.deletedAccount : person.full_name;
