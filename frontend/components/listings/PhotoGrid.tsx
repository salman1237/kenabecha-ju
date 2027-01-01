"use client";

import { ChevronLeft, ChevronRight, ImagePlus, LoaderCircle, Star, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { FieldError } from "@/components/ui/FormField";
import { SmartImage } from "@/components/ui/SmartImage";
import { DragHandle, SortableItem, SortableList } from "@/components/ui/sortable-list";
import { useLanguage } from "@/context/LanguageContext";
import { useNavigation } from "@/context/NavigationContext";
import { deleteListingImage, getListing, reorderListingImages, uploadListingImage } from "@/lib/api/listings";
import { translateApiError } from "@/lib/i18n/errors";
import { cn } from "@/lib/utils";
import type { Listing } from "@/types/api";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

type Photo = { id: string; url: string };
export interface PhotoList {
  photos: Photo[];
  add: (files: File[]) => void;
  remove: (id: string) => void;
  /** Every id, in the new order. */
  reorder: (ids: string[]) => void;
  busy: boolean;
  error: string | null;
}

/** Photos of a listing that does not exist yet. They wait here until it does. */
export function useLocalPhotos(): PhotoList & { files: File[]; clear: () => void } {
  const { listing_photos: most } = useNavigation().limits;
  const [list, setList] = useState<(Photo & { file: File })[]>([]);
  const all = useRef<string[]>([]);
  useEffect(() => () => all.current.forEach((url) => URL.revokeObjectURL(url)), []);
  return {
    photos: list,
    files: list.map((p) => p.file),
    add: (files) => {
      const added = files.map((file) => {
        const url = URL.createObjectURL(file);
        all.current.push(url);
        return { id: url, url, file };
      });
      setList((before) => [...before, ...added].slice(0, most));
    },
    remove: (id) => setList((before) => before.filter((p) => p.id !== id)),
    reorder: (ids) => setList((before) => ids.map((id) => before.find((p) => p.id === id)!)),
    clear: () => setList([]),
    busy: false,
    error: null,
  };
}

/** Photos of a listing that is on the server. Every change is saved at once, so there is nothing to cancel. */
export function useServerPhotos(listing: Listing | undefined, onChange: (listing: Listing) => void): PhotoList {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (work: (id: string) => Promise<unknown>) => {
    if (!listing) return;
    setBusy(true);
    setError(null);
    try {
      await work(listing.id);
    } catch (err) {
      setError(translateApiError(err, t));
    }
    // Also after a failure: some of the photos may have arrived.
    await getListing(listing.id).then(onChange, () => {});
    setBusy(false);
  };
  return {
    photos: listing?.images.map((image) => ({ id: image.id, url: image.image_url })) ?? [],
    add: (files) =>
      run(async (id) => {
        for (const file of files) await uploadListingImage(id, file);
      }),
    remove: (photo) => run((id) => deleteListingImage(id, photo)),
    reorder: (ids) => run((id) => reorderListingImages(id, ids)),
    busy,
    error,
  };
}

const round = "grid size-11 place-items-center bg-surface text-ink transition-colors hover:bg-sunk disabled:opacity-40";

/** The photos in their order. Move them by dragging or with the arrows, and drop new ones anywhere on the grid. */
export function PhotoGrid({ list }: { list: PhotoList }) {
  const { t, fmt } = useLanguage();
  const { photos, busy } = list;
  const ids = photos.map((p) => p.id);
  const { listing_photos: most } = useNavigation().limits;
  const room = most - photos.length;
  const [over, setOver] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const take = (files: FileList | null) => {
    if (!files?.length || busy) return;
    const chosen = Array.from(files);
    const good = chosen.filter((f) => TYPES.includes(f.type) && f.size <= MAX_BYTES);
    const bad = chosen.find((f) => !good.includes(f));
    setProblem(
      bad
        ? t.listingForm.photoWrong.replace("{name}", bad.name)
        : good.length > room
          ? t.listingForm.photoTooMany.replace("{n}", fmt.number(most))
          : null,
    );
    if (good.length) list.add(good.slice(0, room));
  };
  const move = (from: number, to: number) => {
    const next = [...ids];
    next.splice(to, 0, ...next.splice(from, 1));
    list.reorder(next);
  };

  return (
    <div
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setOver(false);
        take(e.dataTransfer.files);
      }}
    >
      <SortableList
        ids={ids}
        onReorder={list.reorder}
        disabled={busy}
        strategy="grid"
        className="grid grid-cols-2 gap-3 md:grid-cols-[repeat(auto-fill,minmax(168px,1fr))]"
      >
        {photos.map((photo, i) => {
          const name = t.listingForm.photoNumber.replace("{n}", fmt.number(i + 1));
          return (
            <SortableItem
              key={photo.id}
              id={photo.id}
              disabled={busy}
              className="relative aspect-square animate-popin overflow-hidden rounded-xl bg-sunk"
            >
              <SmartImage src={photo.url} alt={name} sizes="200px" />
              {i === 0 ? (
                <span className="absolute top-2 left-2 rounded-sm bg-ink px-2.5 pt-1 pb-0.5 text-sm font-[580] text-page">
                  {t.listingForm.coverPhoto}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => move(i, 0)}
                  aria-label={`${t.listingForm.makeCover}: ${name}`}
                  title={t.listingForm.makeCover}
                  className={cn(round, "absolute top-1.5 left-1.5 rounded-full")}
                >
                  <Star className="size-5" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => list.remove(photo.id)}
                aria-label={`${t.listingForm.removePhoto}: ${name}`}
                className={cn(round, "absolute top-1.5 right-1.5 rounded-full")}
              >
                <X className="size-5" aria-hidden="true" />
              </button>
              {photos.length > 1 && (
                <>
                  <span className="absolute bottom-1.5 left-1.5 flex gap-1.5">
                    <button
                      type="button"
                      disabled={busy || i === 0}
                      onClick={() => move(i, i - 1)}
                      aria-label={`${t.listingForm.moveLeft}: ${name}`}
                      className={cn(round, "rounded-[13px]")}
                    >
                      <ChevronLeft className="size-[21px]" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={busy || i === photos.length - 1}
                      onClick={() => move(i, i + 1)}
                      aria-label={`${t.listingForm.moveRight}: ${name}`}
                      className={cn(round, "rounded-[13px]")}
                    >
                      <ChevronRight className="size-[21px]" aria-hidden="true" />
                    </button>
                  </span>
                  <DragHandle
                    label={`${t.common.dragToReorder}: ${name}`}
                    className="absolute right-1.5 bottom-1.5 rounded-[13px] bg-surface text-ink"
                  />
                </>
              )}
            </SortableItem>
          );
        })}
        {room > 0 && (
          <li>
            <label
              className={cn(
                "relative grid aspect-square cursor-pointer content-center justify-items-center gap-2 rounded-xl border-2 border-dashed border-ctl p-2.5 text-center leading-snug font-semibold transition-colors hover:border-flower hover:bg-surface has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-sky",
                over && "border-flower bg-flower-soft",
              )}
            >
              <input
                type="file"
                accept={TYPES.join()}
                multiple
                disabled={busy}
                className="absolute inset-0 size-full cursor-pointer opacity-0"
                aria-label={t.listingForm.addPhotos}
                onChange={(e) => {
                  take(e.target.files);
                  e.target.value = "";
                }}
              />
              {busy ? (
                <LoaderCircle className="size-[30px] animate-turn stroke-[1.6] text-flower" aria-hidden="true" />
              ) : (
                <ImagePlus className="size-[30px] stroke-[1.6] text-flower" aria-hidden="true" />
              )}
              <span>
                {busy ? t.common.saving : t.listingForm.addPhotos}
                {!busy && <span className="block text-sm font-normal text-ink2 max-md:hidden">{t.listingForm.dropPhotos}</span>}
              </span>
            </label>
          </li>
        )}
      </SortableList>
      <p className="mt-3.5 text-sm text-ink2">{t.listingForm.photosHint}</p>
      <FieldError className="mt-2">{problem ?? list.error}</FieldError>
    </div>
  );
}
