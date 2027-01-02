import { cn } from "@/lib/utils";

/** Eleven drawings of our own, instead of emoji that look different on every device. */
const DRAWINGS = {
  books: (
    <>
      <path d="M8 15c8-3 17-3 24 2v37c-7-5-16-5-24-2z" fill="#fff" />
      <path d="M56 15c-8-3-17-3-24 2v37c7-5 16-5 24-2z" fill="#F7BBD0" />
      <path d="M14 24c4-1 8-1 12 1M14 32c4-1 8-1 12 1M14 40c4-1 8-1 12 1" />
      <path d="M42 9l9 .5V28l-4.500-3.500L42 28z" fill="#C2185B" />
    </>
  ),
  electronics: (
    <>
      <path d="M12 14a4 4 0 0 1 4-4h32a4 4 0 0 1 4 4v26H12z" fill="#7CC4DA" />
      <path d="M6 40h52l-3 9a4 4 0 0 1-4 3H13a4 4 0 0 1-4-3z" fill="#fff" />
      <path d="M34 16l-8 11h6l-2 8 9-12h-6z" fill="#FFD21F" />
    </>
  ),
  hostel: (
    <>
      <path d="M9 9v47M55 9v47" data-open="" />
      <path d="M9 22h46v8H9zM9 43h46v8H9z" fill="#F2C879" />
      <path d="M13 22v-4a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3v4zM13 43v-4a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3v4z" fill="#fff" />
      <path d="M26 22c0-4 3-5 7-5h22v5z" fill="#C2185B" />
      <path d="M26 43c0-4 3-5 7-5h22v5z" fill="#0F7F50" />
    </>
  ),
  fashion: (
    <>
      <path d="M32 17c0-4 6-3 6-7 0-3-3-5-6-5s-5 2-5 4" data-open="" />
      <path d="M32 17L11 28l5 12 6-3v21h20V37l6 3 5-12z" fill="#C2185B" />
      <path d="M25 21c1 5 4 7 7 7s6-2 7-7" fill="#fff" />
      <path d="M22 49h20" stroke="#FFD21F" strokeWidth="3" />
    </>
  ),
  food: (
    <>
      <path d="M10 30h44v14a12 12 0 0 1-12 12H22a12 12 0 0 1-12-12z" fill="#FF8F6B" />
      <path d="M10 34H5M54 34h5M18 12c-2-3 2-4 0-7M46 12c-2-3 2-4 0-7" data-open="" />
      <path d="M12 30c0-7 9-11 20-11s20 4 20 11z" fill="#fff" />
      <circle cx="32" cy="16" r="3.500" fill="#FFD21F" />
    </>
  ),
  sports: (
    <>
      <path d="M41 5l6 3-6 12-6-3z" fill="#C2185B" />
      <path d="M35 17l8 4-14 30a5 5 0 0 1-7 2l-4-2a5 5 0 0 1-2-7z" fill="#F2C879" />
      <circle cx="47" cy="45" r="10" fill="#fff" />
      <path d="M42 37c4 4 5 11 3 17M52 37c-3 4-4 10-2 16" strokeDasharray="1 5" />
    </>
  ),
  services: (
    <>
      <path d="M15 21V9h34v12" fill="#fff" />
      <rect x="7" y="21" width="50" height="24" rx="5" fill="#7CC4DA" />
      <path d="M16 36h32v20H16z" fill="#fff" />
      <path d="M22 43h20M22 49h13" />
      <circle cx="48" cy="28" r="2.200" fill="#C2185B" stroke="none" />
    </>
  ),
  jewellery: (
    <>
      <path d="M32 6c-5 0-7 7 0 8" data-open="" />
      <path d="M20 14h24l9 13-21 30L11 27z" fill="#F7BBD0" />
      <path d="M11 27h42M20 14l5 13 7 30 7-30 5-13M25 27l7-13 7 13" />
    </>
  ),
  toys: (
    <>
      <circle cx="17" cy="16" r="8" fill="#F2C879" />
      <circle cx="47" cy="16" r="8" fill="#F2C879" />
      <circle cx="32" cy="29" r="20" fill="#F2C879" />
      <ellipse cx="32" cy="36" rx="10" ry="8" fill="#fff" />
      <path d="M29 33h6l-3 3zM32 36v3M28 40c2 2 6 2 8 0" />
      <path d="M24 26v1M40 26v1" strokeWidth="4" />
      <path d="M32 54l-12-6v12zM32 54l12-6v12z" fill="#C2185B" />
    </>
  ),
  cosmetics: (
    <>
      <path d="M14 26V13l10-6v19z" fill="#FF8F6B" />
      <path d="M12 26h14v10H12z" fill="#FFD21F" />
      <path d="M8 36h22v21H8z" fill="#C2185B" />
      <path d="M37 38h19v15a4 4 0 0 1-4 4H41a4 4 0 0 1-4-4z" fill="#F7BBD0" />
      <path d="M35 29h23v9H35z" fill="#fff" />
      <path d="M42 48h9" />
      <path d="M46 9v10M41 14h10" data-open="" />
    </>
  ),
  other: (
    <>
      <path d="M8 22l24-10 24 10v26L32 58 8 48z" fill="#F2C879" />
      <path d="M8 22l24 10 24-10M32 32v26" />
      <path d="M20 17l24 10v9l-6-3v-4L14 19.500z" fill="#C2185B" />
    </>
  ),
};
export type CategoryDrawing = keyof typeof DRAWINGS;

/** The database and the phone app keep an emoji for each category. The first one of a row is what the admin page stores. */
export const CATEGORY_EMOJI: Record<CategoryDrawing, string[]> = {
  books: ["📚", "📖", "📝", "✏", "🎓"],
  electronics: ["💻", "📱", "🎧", "🔌", "🖥", "📷"],
  hostel: ["🛏", "🪑", "🏠", "🛋", "🍳"],
  fashion: ["👕", "👗", "👟", "👜", "🎒", "⌚"],
  food: ["🍱", "🍲", "🍔", "🍕", "🍰", "🐟", "🍗", "☕", "🥗"],
  sports: ["🏏", "⚽", "🏀", "🏸", "🚲", "🏋"],
  services: ["🛠", "🔧", "🖨", "✂", "📸"],
  jewellery: ["💎", "💍", "📿"],
  toys: ["🧸", "🎲", "🧩", "🎮", "🪀"],
  cosmetics: ["💄", "🧴", "💅", "🧼"],
  other: ["📦"],
};

export function categoryDrawing(icon: string | null | undefined, slug?: string): CategoryDrawing {
  const all = Object.keys(DRAWINGS) as CategoryDrawing[];
  const emoji = icon?.replaceAll("\uFE0F", "");
  return (
    all.find((name) => emoji && CATEGORY_EMOJI[name].includes(emoji)) ??
    all.find((name) => slug?.startsWith(name)) ??
    "other"
  );
}

/** The drawing of a category. It says nothing to a screen reader: the name always stands next to it. */
export function CategoryIcon({
  icon,
  slug,
  drawing = categoryDrawing(icon, slug),
  className,
}: {
  icon?: string | null;
  slug?: string;
  drawing?: CategoryDrawing;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      stroke="#16302A"
      strokeWidth="2.6"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
      // Lines that stand free need another colour on a dark page.
      className={cn("size-16 shrink-0 dark:[&_[data-open]]:stroke-ink2", className)}
    >
      {DRAWINGS[drawing]}
    </svg>
  );
}
