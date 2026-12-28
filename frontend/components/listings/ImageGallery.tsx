"use client";

import { Dialog } from "@base-ui/react/dialog";
import { ChevronLeft, ChevronRight, Images, Maximize2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { SmartImage } from "@/components/ui/SmartImage";
import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";
import type { ListingImage } from "@/types/api";

const trackClass = "flex size-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none]";

/** A row of pictures the browser itself lets you swipe. `active` follows whichever one it rests on. */
function useSlides(count: number, start: number, onMove?: (index: number) => void) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(start);

  const show = useCallback((index: number, how: ScrollBehavior) => {
    const el = track.current;
    el?.scrollTo({ left: index * el.clientWidth, behavior: how });
  }, []);
  const go = (index: number) => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    show((index + count) % count, still ? "instant" : "smooth");
  };
  const onScroll = () => {
    const el = track.current;
    if (!el?.clientWidth) return;
    const index = Math.min(count - 1, Math.max(0, Math.round(el.scrollLeft / el.clientWidth)));
    if (index === active) return;
    setActive(index);
    onMove?.(index);
  };
  return { track, active, show, go, onScroll };
}

export function ImageGallery({ images, title }: { images: ListingImage[]; title: string }) {
  const { t, fmt } = useLanguage();
  const count = images.length;
  const { track, active, show, go, onScroll } = useSlides(count, 0);
  const place = `${fmt.number(active + 1)} / ${fmt.number(count)}`;

  if (!count)
    return (
      <div className="grid aspect-[1/0.84] place-items-center rounded-3xl bg-sunk text-ink2 max-md:-mx-4 max-md:rounded-none lg:row-start-1">
        <p className="grid justify-items-center gap-2">
          <Images className="size-9 stroke-[1.6]" aria-hidden="true" />
          {t.common.noPhoto}
        </p>
      </div>
    );

  return (
    <section aria-label={t.listing.photos} className="min-w-0 lg:row-start-1">
      <div className="relative aspect-[1/0.9] overflow-hidden bg-sunk max-md:-mx-4 md:aspect-[1/0.84] md:rounded-[26px]">
        <div ref={track} onScroll={onScroll} tabIndex={-1} className={trackClass}>
          {images.map((image, i) => (
            <div key={image.id} className="size-full shrink-0 snap-center snap-always">
              <SmartImage
                src={image.image_url}
                alt={`${title}, ${t.listing.photo} ${fmt.number(i + 1)}`}
                eager={i === 0}
                sizes="(max-width: 1023px) 100vw, 660px"
              />
            </div>
          ))}
        </div>
        {count > 1 && <Arrows onPrevious={() => go(active - 1)} onNext={() => go(active + 1)} />}
        <Dialog.Root>
          <Dialog.Trigger
            aria-label={`${t.listing.enlarge}, ${place}`}
            className="absolute right-4 bottom-4"
            render={<Button variant="ink" size="sm" />}
          >
            <Maximize2 className="size-[18px]" aria-hidden="true" />
            <span className="t-num">{place}</span>
          </Dialog.Trigger>
          <Viewer images={images} title={title} start={active} onMove={(index) => show(index, "instant")} />
        </Dialog.Root>
      </div>

      {count > 1 && (
        // The ring of the chosen one needs room around it.
        <div className="-mx-1.5 mt-2 flex gap-2 overflow-x-auto px-1.5 py-1.5 [scrollbar-width:none] md:gap-3">
          {images.map((image, i) => (
            <button
              key={image.id}
              type="button"
              aria-label={`${t.listing.photo} ${fmt.number(i + 1)}`}
              aria-pressed={i === active}
              onClick={() => go(i)}
              className="h-[58px] w-[68px] shrink-0 overflow-hidden rounded-[11px] opacity-80 shadow-[0_0_0_1px_var(--line)] transition-[opacity,box-shadow] hover:opacity-100 aria-pressed:opacity-100 aria-pressed:shadow-[0_0_0_3px_var(--bg),0_0_0_6px_var(--flower)] md:h-20 md:w-24 md:rounded-[14px]"
            >
              <SmartImage src={image.image_url} alt="" sizes="96px" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function Arrows({ onPrevious, onNext }: { onPrevious: () => void; onNext: () => void }) {
  const { t } = useLanguage();
  const round =
    "absolute top-1/2 z-1 -mt-[26px] grid size-[52px] place-items-center rounded-full bg-surface text-ink transition-transform duration-200 ease-snap hover:scale-108 active:scale-95 max-md:size-11 max-md:-mt-[22px]";
  return (
    <>
      <button type="button" onClick={onPrevious} aria-label={t.listing.previousPhoto} className={cn(round, "left-3 md:left-4")}>
        <ChevronLeft className="size-[26px]" aria-hidden="true" />
      </button>
      <button type="button" onClick={onNext} aria-label={t.listing.nextPhoto} className={cn(round, "right-3 md:right-4")}>
        <ChevronRight className="size-[26px]" aria-hidden="true" />
      </button>
    </>
  );
}

/** The photos on the whole screen: swipe, arrow keys, and a tap to look closer. */
function Viewer({
  images,
  title,
  start,
  onMove,
}: {
  images: ListingImage[];
  title: string;
  start: number;
  onMove: (index: number) => void;
}) {
  const { t } = useLanguage();
  return (
    <Dialog.Portal>
      <Dialog.Popup
        aria-label={`${title}, ${t.listing.photos}`}
        className="light fixed inset-0 z-50 animate-dim bg-[#06100c]/95 text-white transition-opacity duration-150 data-ending-style:opacity-0"
      >
        <Slides images={images} title={title} start={start} onMove={onMove} />
        <Dialog.Close
          className="absolute top-4 right-4 md:top-5 md:right-5"
          render={<Button variant="outline" size="sm" />}
        >
          <X aria-hidden="true" />
          {t.common.close}
        </Dialog.Close>
      </Dialog.Popup>
    </Dialog.Portal>
  );
}

function Slides({ images, title, start, onMove }: { images: ListingImage[]; title: string; start: number; onMove: (index: number) => void }) {
  const { t, fmt } = useLanguage();
  const [near, setNear] = useState(false);
  const { track, active, show, go, onScroll } = useSlides(images.length, start, (index) => {
    setNear(false);
    onMove(index);
  });
  // A closer look begins in the middle of the photo.
  useEffect(() => {
    const slide = near && track.current?.children[active];
    if (slide) slide.scrollTo((slide.scrollWidth - slide.clientWidth) / 2, (slide.scrollHeight - slide.clientHeight) / 2);
  }, [near, active, track]);
  // The focus goes along with the arrow keys.
  useEffect(() => {
    if (track.current?.contains(document.activeElement))
      track.current.children[active].querySelector("button")?.focus({ preventScroll: true });
  }, [active, track]);
  useEffect(() => show(start, "instant"), []); // eslint-disable-line react-hooks/exhaustive-deps -- only where it opens

  return (
    <div
      className="size-full"
      onKeyDown={(e) => {
        // While a photo is close, the arrow keys move around in it.
        if (near || images.length < 2 || !["ArrowRight", "ArrowLeft"].includes(e.key)) return;
        e.preventDefault();
        go(active + (e.key === "ArrowRight" ? 1 : -1));
      }}
    >
      <div ref={track} onScroll={onScroll} tabIndex={-1} className={cn(trackClass, near && "overflow-x-hidden")}>
        {images.map((image, i) => {
          const close = near && i === active;
          return (
            <div
              key={image.id}
              tabIndex={-1}
              className={cn("size-full shrink-0 snap-center snap-always [scrollbar-width:none]", close ? "overflow-auto" : "p-4 md:p-20")}
            >
              <button
                type="button"
                tabIndex={i === active ? 0 : -1}
                aria-pressed={close}
                aria-label={`${t.listing.zoom}: ${t.listing.photo} ${fmt.number(i + 1)}`}
                onClick={() => setNear(!near)}
                className={cn("block transition-none -outline-offset-4", close ? "size-[190%] cursor-zoom-out" : "size-full cursor-zoom-in")}
              >
                <SmartImage
                  src={image.image_url}
                  alt={title}
                  eager={i === start}
                  sizes={close ? "190vw" : "100vw"}
                  wrapperClassName="bg-transparent"
                  className="object-contain"
                />
              </button>
            </div>
          );
        })}
      </div>
      {images.length > 1 && !near && <Arrows onPrevious={() => go(active - 1)} onNext={() => go(active + 1)} />}
    </div>
  );
}
