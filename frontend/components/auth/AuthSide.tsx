import { IdCard, MapPin, MessageCircle } from "lucide-react";

import { OnTheLine, type Place } from "@/components/home/Clothesline";
import { serverGet } from "@/lib/api/server";
import { getTexts } from "@/lib/i18n/server";
import type { Category, Listing, Page } from "@/types/api";

const PLACES: Place[] = [
  [5, 76, 32, -2, 0, 1],
  [41, 90, 21, 2, 0.15, 0.8],
  [67, 64, 28, -1.6, 0.3, 0.94],
  [8, 366, 30, 1.6, 0.4, 1.05],
  [45, 388, 22, -2, 0.55, 0.86],
  [72, 384, 23, 1.8, 0.7, 0.94],
];

/** Next to the form on a wide screen: what hangs on the line today, and how it works here. */
export async function AuthSide() {
  const [{ t }, popular, categories] = await Promise.all([
    getTexts(),
    serverGet<Page<Listing>>("/listings?sort=popular&limit=12"),
    serverGet<Category[]>("/categories"),
  ]);
  const points = [
    { icon: MessageCircle, text: t.auth.sideChat },
    { icon: IdCard, text: t.auth.sideWho },
    { icon: MapPin, text: t.auth.sideMeet },
  ];
  return (
    <aside
      aria-label={t.auth.sideLabel}
      className="relative flex flex-col justify-end overflow-hidden bg-pad px-14 pb-[52px] text-on-pad max-lg:hidden"
    >
      <svg
        viewBox="0 0 100 640"
        preserveAspectRatio="none"
        fill="none"
        stroke="#e9ddb8"
        strokeWidth="3"
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[640px] w-full overflow-visible"
      >
        <path d="M-8 26 C20 88 50 92 70 72 S100 20 108 6" vectorEffect="non-scaling-stroke" />
        <path d="M-8 380 C14 340 30 372 48 378 S86 392 108 344" vectorEffect="non-scaling-stroke" />
      </svg>
      <OnTheLine places={PLACES} listings={popular?.items ?? []} categories={categories ?? []} sizes="230px" />
      <ul className="relative grid max-w-[480px] gap-3.5 pt-[660px]">
        {points.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-3.5 text-lg">
            <Icon className="size-[26px] shrink-0 text-pollen" aria-hidden="true" />
            {text}
          </li>
        ))}
      </ul>
    </aside>
  );
}
