"use client";

import { ImagePlus, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";

import { AuthAlert } from "@/components/auth/AuthAlert";
import { ListingPicker } from "@/components/posts/ListingPicker";
import { PostEditor } from "@/components/posts/PostEditor";
import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup, FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/context/LanguageContext";
import { createPost, deletePostImage, updatePost, uploadPostImage } from "@/lib/api/posts";
import { translateApiError } from "@/lib/i18n/errors";
import { plainPostText } from "@/lib/postText";
import { mediaUrl } from "@/lib/utils";
import type { Post } from "@/types/api";

const MAX_PHOTOS = 6;
const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

/** `file` is only there for a photo that is not on the server yet. */
type Photo = { id: string; url: string; file?: File };

/** Writes a post or changes one. Nothing is saved before the button is pressed, photos included. */
export function PostComposer({
  shopId,
  post,
  onDone,
  onCancel,
}: {
  shopId: string;
  post?: Post;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { t, fmt } = useLanguage();
  const id = useId();
  const [title, setTitle] = useState(post?.title ?? "");
  const [html, setHtml] = useState(post?.description_html ?? "");
  const [items, setItems] = useState(post?.listings.map((l) => l.id) ?? []);
  const [photos, setPhotos] = useState<Photo[]>(post?.images.map((i) => ({ id: i.id, url: i.image_url })) ?? []);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const titleError = title.trim().length < 3 ? t.fieldErrors.postTitle : undefined;
  const textError = plainPostText(html).trim() ? undefined : t.fieldErrors.postText;

  const take = (files: File[]) => {
    const good = files.filter((f) => TYPES.includes(f.type) && f.size <= MAX_BYTES);
    const bad = files.find((f) => !good.includes(f));
    const room = MAX_PHOTOS - photos.length;
    setPhotoError(
      bad
        ? t.listingForm.photoWrong.replace("{name}", bad.name)
        : good.length > room
          ? t.listingForm.photoTooMany.replace("{n}", fmt.number(MAX_PHOTOS))
          : null,
    );
    const added = good.slice(0, room).map((file) => {
      const url = URL.createObjectURL(file);
      urls.current.push(url);
      return { id: url, url, file };
    });
    setPhotos((before) => [...before, ...added]);
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (titleError || textError) {
      const wrong = titleError ? `[id="${id}title"]` : ".post-editor";
      document.querySelector<HTMLElement>(wrong)?.focus();
      return;
    }
    setBusy(true);
    setRefused(null);
    try {
      const words = { title: title.trim(), description_html: html, listing_ids: items };
      const saved = post ? await updatePost(post.id, words) : await createPost({ shop_id: shopId, ...words });
      let lost = false;
      const gone = post?.images.filter((i) => !photos.some((p) => p.id === i.id)) ?? [];
      for (const image of gone) await deletePostImage(saved.id, image.id).catch(() => (lost = true));
      // One after the other, so that they keep their order.
      for (const { file } of photos) if (file) await uploadPostImage(saved.id, file).catch(() => (lost = true));
      if (lost) toast.error(t.posts.photosMissing);
      else toast.success(t.posts.sentOk);
      onDone();
    } catch (err) {
      setRefused(translateApiError(err, t));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} noValidate className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <FormField label={t.posts.titleLabel} htmlFor={`${id}title`} error={tried ? titleError : undefined}>
        <Input
          id={`${id}title`}
          value={title}
          maxLength={200}
          placeholder={t.posts.titleExample}
          onChange={(e) => setTitle(e.target.value)}
        />
      </FormField>
      <div className="grid min-w-0 gap-[7px]">
        <span className="leading-[1.3] font-semibold">{t.posts.text}</span>
        <PostEditor
          value={post?.description_html ?? ""}
          onChange={setHtml}
          label={t.posts.text}
          error={tried && textError ? `${id}text-error` : undefined}
        />
        {tried && <FieldError id={`${id}text-error`}>{textError}</FieldError>}
      </div>
      <FieldGroup
        label={t.listing.photos}
        optional
        error={photoError ?? undefined}
        hint={t.posts.photosHint.replace("{n}", fmt.number(MAX_PHOTOS))}
      >
        <ul className="flex flex-wrap gap-2.5">
          {photos.map((photo, i) => (
            <li key={photo.id} className="relative h-[92px] w-28 overflow-hidden rounded-lg bg-sunk">
              {/* A chosen file has an address of its own, which the image service cannot read. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mediaUrl(photo.url)} alt="" className="size-full object-cover" />
              <button
                type="button"
                aria-label={`${t.listingForm.removePhoto}: ${t.listingForm.photoNumber.replace("{n}", fmt.number(i + 1))}`}
                onClick={() => setPhotos((before) => before.filter((p) => p.id !== photo.id))}
                className="absolute top-1 right-1 grid size-11 place-items-center rounded-full bg-surface text-ink transition-colors hover:bg-sunk"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </li>
          ))}
          {photos.length < MAX_PHOTOS && (
            <li>
              <Button type="button" variant="outline" className="h-[92px]" onClick={() => field.current?.click()}>
                <ImagePlus aria-hidden="true" />
                {t.listingForm.addPhotos}
              </Button>
            </li>
          )}
        </ul>
        <input
          ref={field}
          type="file"
          multiple
          accept={TYPES.join()}
          className="hidden"
          onChange={(e) => {
            take(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
      </FieldGroup>
      <FieldGroup label={t.posts.items} optional>
        <ListingPicker shopId={shopId} value={items} onChange={setItems} />
      </FieldGroup>
      <AuthAlert>{refused}</AuthAlert>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
        <Button type="submit" loading={busy}>
          {t.posts.send}
        </Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>
          {t.common.cancel}
        </Button>
        <p className="basis-full text-sm text-ink2 lg:flex-1 lg:basis-72">
          {post && post.status !== "pending" ? t.posts.resendHint : t.posts.sendHint}
        </p>
      </div>
    </form>
  );
}
