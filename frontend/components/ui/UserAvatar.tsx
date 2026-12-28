"use client";

import { SmartImage } from "@/components/ui/SmartImage";
import { cn } from "@/lib/utils";

const TINTS = [
  "bg-tint-0 text-on-tint",
  "bg-tint-1 text-on-tint",
  "bg-tint-2 text-on-tint",
  "bg-tint-3 text-on-tint",
  "bg-tint-4 text-on-tint",
  "bg-tint-5 text-on-tint",
  "bg-tint-6 text-white",
  "bg-tint-7 text-white",
];

const tintOf = (name: string) => TINTS[[...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % TINTS.length];

function initials(name: string, letters: number): string {
  const words = name.trim().split(/\s+/);
  const picked = words.length > 1 && letters > 1 ? [words[0], words[words.length - 1]] : [words[0]];
  return picked
    .map((word) => [...word][0] ?? "")
    .join("")
    .toUpperCase();
}

/** A person is round and shows two letters, a shop has corners and shows one. The colour always follows the name. */
export function UserAvatar({
  name,
  avatarUrl,
  shop = false,
  className,
  sizes = "64px",
}: {
  name: string;
  avatarUrl: string | null | undefined;
  shop?: boolean;
  className?: string;
  sizes?: string;
}) {
  return (
    <span
      className={cn(
        "relative inline-grid size-11 shrink-0 place-items-center overflow-hidden text-base leading-none font-bold",
        shop ? "rounded-[13px]" : "rounded-full",
        tintOf(name),
        className,
      )}
    >
      <SmartImage
        src={avatarUrl}
        alt=""
        sizes={sizes}
        wrapperClassName={avatarUrl ? undefined : "bg-transparent text-inherit"}
        fallback={
          <span className="pt-0.5" aria-hidden="true">
            {initials(name, shop ? 1 : 2)}
          </span>
        }
      />
    </span>
  );
}
