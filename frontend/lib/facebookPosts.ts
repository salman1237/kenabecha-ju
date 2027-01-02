import posts from "@/content/facebook-posts.json";

/** A poster for the Facebook page. marketing/posters/draw.mjs writes the list and the pictures. */
export type FacebookPost = {
  key: string;
  /** What it is about, in a few words. */
  about: string;
  title: string;
  caption: string;
  /** From this day on it goes before the others, "2027-01-12". */
  day?: string;
  /** An occasion without a date. */
  when?: { en: string; bn: string };
};
export const FACEBOOK_POSTS: FacebookPost[] = posts;

export const pictureOf = (post: FacebookPost) => `/facebook/${post.key}.png`;

/** The day on campus, "2027-01-12", wherever the reader is. */
export const campusDay = (at: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(at);

/** How many days a poster for a certain day still fits. After that it waits in the list like the others with a day. */
const FITS_FOR_DAYS = 3;

/** What to post next: one whose day has come, else the next of the daily ones. */
export function nextPost(posted: (key: string) => boolean, today: string): FacebookPost | undefined {
  const left = FACEBOOK_POSTS.filter((post) => !posted(post.key));
  const age = (day: string) => (Date.parse(today) - Date.parse(day)) / 86_400_000;
  return left.find(({ day }) => day && age(day) >= 0 && age(day) < FITS_FOR_DAYS) ?? left.find(({ day, when }) => !day && !when);
}
