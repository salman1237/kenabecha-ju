"use client";

import { ImageOff } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import { useLanguage } from "@/context/LanguageContext";
import { cn, mediaUrl } from "@/lib/utils";

/**
 * Every picture of the site: right size and format, a shimmer while it loads, and something to show when there is
 * none or its address is dead. The box around it decides the size. The picture is never hidden, because until
 * JavaScript runs nothing could show it again.
 */
export function SmartImage({
  src,
  alt,
  className,
  wrapperClassName,
  fallback,
  eager = false,
  sizes = "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw",
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  wrapperClassName?: string;
  fallback?: React.ReactNode;
  /** For pictures that are on screen when the page opens. */
  eager?: boolean;
  sizes?: string;
}) {
  const { t } = useLanguage();
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <span className={cn("grid h-full w-full place-items-center bg-sunk text-ink2", wrapperClassName)}>
        {fallback ?? <ImageOff className="size-7 stroke-[1.6]" role="img" aria-label={t.common.noPhoto} />}
      </span>
    );
  }

  return (
    <span className={cn("relative block h-full w-full overflow-hidden bg-sunk", !loaded && "shimmer", wrapperClassName)}>
      <Image
        src={mediaUrl(src)}
        alt={alt}
        fill
        sizes={sizes}
        priority={eager}
        loading={eager ? undefined : "lazy"}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={cn("object-cover", className)}
      />
    </span>
  );
}
