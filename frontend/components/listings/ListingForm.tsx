"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { MapPin } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { FormProvider, useForm, useWatch, type FieldErrors } from "react-hook-form";

import { AuthAlert } from "@/components/auth/AuthAlert";
import { CategoryPicker, OTHER, isOther } from "@/components/listings/CategoryPicker";
import { ListingPreview } from "@/components/listings/ListingPreview";
import { OptionRows } from "@/components/listings/OptionRows";
import { PhotoGrid, useLocalPhotos, useServerPhotos } from "@/components/listings/PhotoGrid";
import { TagInput } from "@/components/listings/TagInput";
import { Button, ButtonLink } from "@/components/ui/button";
import { PickCard } from "@/components/ui/checkbox";
import { chipClass } from "@/components/ui/chip";
import { FieldGroup, FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useFieldError } from "@/hooks/useFieldError";
import { usePhone } from "@/hooks/useMediaQuery";
import { getCategories } from "@/lib/api/categories";
import { createListing, updateListing, uploadListingImage, type ListingPayload } from "@/lib/api/listings";
import { getMyShops } from "@/lib/api/shops";
import { translateApiError } from "@/lib/i18n/errors";
import { cn } from "@/lib/utils";
import { type ListingFormValues, listingSchema } from "@/lib/validation/listing";
import type { Category, Listing, Shop } from "@/types/api";

/** What is asked in each step of the phone version. The first one is the photos, which are never required. */
const FIELDS: (keyof ListingFormValues)[][] = [
  [],
  ["shop_id", "title", "category_id", "custom_category", "condition", "description"],
  ["price_type", "price", "unit", "hasVariants", "variants"],
  ["fulfillment_type", "pickup_address"],
];
const LAST = FIELDS.length - 1;

/** "450.00" from the server is 450 for people. */
const plain = (price: string | null | undefined) => (price ? String(Number(price)) : "");

/** Whoever waits for the photos to arrive wants to know which one is on its way. */
type Progress = "saving" | "photos" | null;

/**
 * Selling something, and changing it later. On a phone a new listing is asked for in four short steps. The fields
 * and the rules are the same, only one part shows at a time.
 */
export function ListingForm({
  listing,
  defaultShopId,
  onDone,
  onListingChange,
}: {
  /** The listing to change. Without it, a new one is made. */
  listing?: Listing;
  defaultShopId?: string;
  onDone: (listing: Listing, photosMissing: boolean) => void;
  /** Photos of an existing listing are saved at once, without the button below the form. */
  onListingChange?: (listing: Listing) => void;
}) {
  const { t, fmt } = useLanguage();
  const { user } = useAuth();
  const say = useFieldError();
  const phone = usePhone();
  const id = useId();
  const [shops, setShops] = useState<Shop[]>([]);
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [tags, setTags] = useState<string[]>(listing?.tags.map((tag) => tag.name) ?? []);
  const [refused, setRefused] = useState<string | null>(null);
  const [progress, setProgress] = useState<Progress>(null);
  const [step, setStep] = useState(0);
  const top = useRef<HTMLDivElement>(null);
  const local = useLocalPhotos();
  const server = useServerPhotos(listing, onListingChange ?? (() => {}));
  const photos = listing ? server : local;
  // One step at a time only for a new listing. Somebody who changes a price wants to see the whole of it.
  const wizard = !listing;

  const form = useForm<ListingFormValues>({
    resolver: zodResolver(listingSchema),
    defaultValues: {
      title: listing?.title ?? "",
      description: listing?.description ?? "",
      price_type: listing?.price_type ?? "fixed",
      price: plain(listing?.price),
      unit: listing?.unit ?? "",
      condition: listing?.condition,
      shop_id: listing?.shop?.id ?? defaultShopId ?? "",
      category_id: listing?.category?.id ?? (listing?.custom_category ? OTHER : ""),
      custom_category: listing?.custom_category ?? "",
      fulfillment_type: listing?.fulfillment_type ?? "pickup",
      pickup_address: listing?.pickup_address ?? "",
      hasVariants: !!listing?.variants.length,
      variants:
        listing?.variants.map((v) => ({
          name: v.name,
          price: plain(v.price) || "0",
          unit: v.unit ?? "",
          is_available: v.is_available,
        })) ?? [],
    },
  });
  const {
    register,
    trigger,
    setValue,
    setError,
    control,
    formState: { errors, isSubmitted },
  } = form;
  const values = { ...form.getValues(), ...useWatch({ control }) } as ListingFormValues;
  const set = (name: keyof ListingFormValues, value: string | boolean | undefined) =>
    setValue(name, value as never, { shouldValidate: isSubmitted || !!errors[name], shouldDirty: true });

  useEffect(() => {
    getCategories().then(setCategories, () => setCategories([]));
    if (listing) return;
    getMyShops().then(
      (mine) => {
        setShops(mine);
        // An old link may name a shop that this person has left.
        if (defaultShopId && !mine.some((s) => s.id === defaultShopId)) setValue("shop_id", "");
      },
      () => {},
    );
  }, [listing, defaultShopId, setValue]);

  const forShop = !!values.shop_id;
  const shop = listing ? listing.shop : (shops.find((s) => s.id === values.shop_id) ?? null);
  const options = forShop && values.hasVariants;
  const other = isOther(values.category_id, categories);

  const show = (next: number) => {
    setStep(next);
    // After the new part is on the page.
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0 });
      top.current?.querySelector<HTMLElement>(`[data-step="${next}"] h2`)?.focus({ preventScroll: true });
    });
  };

  const missingKind = (v: ListingFormValues) =>
    isOther(v.category_id, categories) &&
    !v.custom_category?.trim() &&
    !categories?.some((c) => c.slug === OTHER);

  const next = async () => {
    if (!(await trigger(FIELDS[step], { shouldFocus: true }))) return;
    if (step === 1 && missingKind(form.getValues())) return setError("custom_category", { message: "customCategory" });
    show(step + 1);
  };

  const save = async (v: ListingFormValues) => {
    if (missingKind(v)) {
      show(1);
      return setError("custom_category", { message: "customCategory" });
    }
    setRefused(null);
    setProgress("saving");
    const kind = isOther(v.category_id, categories) ? v.custom_category?.trim() : null;
    const free = v.price_type === "free";
    const payload: ListingPayload = {
      title: v.title,
      description: v.description,
      // With options, the server takes the price of the cheapest one.
      price_type: options ? "fixed" : v.price_type,
      price: free ? null : Number(v.price) || null,
      unit: free ? null : v.unit?.trim() || null,
      // The server knows that everything in a shop is new.
      condition: forShop ? undefined : v.condition,
      shop_id: listing ? undefined : v.shop_id || null,
      category_id: kind
        ? null
        : v.category_id === OTHER
          ? (categories?.find((c) => c.slug === OTHER)?.id ?? null)
          : v.category_id,
      custom_category: kind || null,
      tags,
      fulfillment_type: v.fulfillment_type,
      pickup_address: v.fulfillment_type === "delivery" ? null : v.pickup_address?.trim(),
      // An empty list takes the options off a shop listing. A personal one must not mention options at all.
      variants: options
        ? v.variants!.map((o) => ({
            name: o.name,
            price: Number(o.price) || 0,
            unit: o.unit?.trim() || null,
            is_available: o.is_available,
          }))
        : listing?.shop
          ? []
          : undefined,
    };

    try {
      if (listing) return onDone(await updateListing(listing.id, payload), false);
      const made = await createListing(payload);
      let missing = false;
      if (local.files.length) {
        setProgress("photos");
        // One after the other: the order of the photos is the order in which they arrive.
        for (const file of local.files) await uploadListingImage(made.id, file).catch(() => (missing = true));
      }
      onDone(made, missing);
    } catch (err) {
      setRefused(translateApiError(err, t));
    } finally {
      setProgress(null);
    }
  };

  /** On a phone the mistake may be in a step that is not on the screen. */
  const wrong = (found: FieldErrors<ListingFormValues>) => {
    if (!wizard || !phone) return;
    const first = FIELDS.findIndex((fields) => fields.some((name) => found[name]));
    if (first >= 0 && first !== step) show(first);
  };

  const section = (n: number, title: string, hint?: string) => ({
    title,
    hint,
    n,
    className: cn(wizard && step !== n && "max-md:hidden"),
  });
  const radio = `${id}-`;

  const submitText =
    progress === "photos" ? t.listingForm.uploadingPhotos : listing ? t.common.saving : t.listingForm.publishing;
  const submitLabel = listing ? t.listingForm.submitEdit : t.listingForm.submitCreate;

  return (
    <FormProvider {...form}>
      <div ref={top} className="grid items-start gap-14 lg:grid-cols-[minmax(0,1fr)_320px]">
        <form
          noValidate
          onSubmit={(e) => {
            // Enter on the keyboard of a phone goes to the next step.
            if (wizard && phone && step < LAST) {
              e.preventDefault();
              return void next();
            }
            return void form.handleSubmit(save, wrong)(e);
          }}
        >
          {wizard && (
            <div className="mb-6 grid gap-2.5 md:hidden">
              <p className="t-h4" aria-live="polite">
                {t.listingForm.stepOf
                  .replace("{n}", fmt.number(step + 1))
                  .replace("{total}", fmt.number(FIELDS.length))}
              </p>
              <div className="h-2 overflow-hidden rounded-full bg-sunk" aria-hidden="true">
                <div
                  className="h-full origin-left rounded-full bg-flower transition-transform duration-350 ease-glide rtl:origin-right"
                  style={{ transform: `scaleX(${(step + 1) / FIELDS.length})` }}
                />
              </div>
            </div>
          )}

          <Part
            {...section(
              0,
              t.listingForm.sectionPhotos,
              `${t.listingForm.sectionPhotosHint.replace("{n}", fmt.number(8))}${listing ? ` ${t.listingForm.photosSavedImmediately}` : ""}`,
            )}
          >
            <PhotoGrid list={photos} />
          </Part>

          <Part {...section(1, t.listingForm.sectionBasics)}>
            {!listing && shops.length > 0 && (
              <FieldGroup label={t.listingForm.sellAs}>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  {/* Somebody who only helps in a shop, and never said who they are at JU, can only sell for it. */}
                  {user?.profile_complete && (
                    <PickCard
                      name={`${radio}as`}
                      checked={!forShop}
                      onChange={() => set("shop_id", "")}
                      title={t.listingForm.personalListing}
                      hint={t.listingForm.personalHint}
                    />
                  )}
                  {shops.map((s) => (
                    <PickCard
                      key={s.id}
                      name={`${radio}as`}
                      checked={values.shop_id === s.id}
                      onChange={() => set("shop_id", s.id)}
                      title={s.shop_name}
                      hint={t.listingForm.shopHint}
                    />
                  ))}
                </div>
              </FieldGroup>
            )}
            <FormField label={t.listingForm.itemTitle} htmlFor="title" error={say(errors.title)}>
              <Input id="title" maxLength={200} autoComplete="off" {...register("title")} />
            </FormField>
            <FieldGroup label={t.listingForm.category} error={say(errors.category_id)}>
              <CategoryPicker
                categories={categories}
                value={values.category_id}
                onChange={(category) => set("category_id", category)}
              />
              {other && (
                <FormField
                  label={t.listingForm.customCategory}
                  htmlFor="custom_category"
                  error={say(errors.custom_category)}
                  className="mt-4 animate-rise"
                >
                  <Input
                    id="custom_category"
                    maxLength={100}
                    placeholder={t.listingForm.customCategoryPlaceholder}
                    {...register("custom_category")}
                  />
                </FormField>
              )}
            </FieldGroup>
            {!forShop && (
              <FieldGroup label={t.listingForm.conditionLabel} error={say(errors.condition)}>
                <div className="flex flex-wrap gap-2">
                  {(["new", "used_like_new", "used_good", "used_fair"] as const).map((condition) => (
                    <label
                      key={condition}
                      className={cn(
                        chipClass,
                        "relative cursor-pointer has-checked:bg-ink has-checked:text-page has-checked:shadow-none has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-sky",
                      )}
                    >
                      <input
                        type="radio"
                        name={`${radio}condition`}
                        checked={values.condition === condition}
                        onChange={() => set("condition", condition)}
                        className="absolute inset-0 size-full cursor-pointer opacity-0"
                      />
                      {t.conditions[condition]}
                    </label>
                  ))}
                </div>
              </FieldGroup>
            )}
            <FormField
              label={t.listingForm.description}
              htmlFor="description"
              hint={t.listingForm.descriptionHint}
              error={say(errors.description)}
            >
              <Textarea id="description" rows={5} {...register("description")} />
            </FormField>
            <FormField label={t.listingForm.tags} htmlFor="tags" hint={t.listingForm.tagsHint} optional>
              <TagInput id="tags" value={tags} onChange={setTags} />
            </FormField>
          </Part>

          <Part {...section(2, options ? t.listingForm.sectionPriceOptions : t.listingForm.sectionPricing)}>
            {forShop && (
              <label className="flex cursor-pointer items-center gap-4 rounded-xl bg-surface px-[18px] py-4">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{t.listingForm.hasVariants}</span>
                  <span className="block text-sm text-ink2">{t.listingForm.sectionVariantsHint}</span>
                </span>
                <Switch
                  aria-label={t.listingForm.hasVariants}
                  checked={!!values.hasVariants}
                  onCheckedChange={(on) => {
                    if (on && !values.variants?.length)
                      setValue("variants", [{ name: "", price: values.price ?? "", unit: "", is_available: true }]);
                    set("hasVariants", on);
                  }}
                />
              </label>
            )}
            {options ? (
              <OptionRows />
            ) : (
              <>
                <FieldGroup label={t.listingForm.priceType}>
                  <Segmented
                    label={t.listingForm.priceType}
                    value={values.price_type}
                    onChange={(type) => set("price_type", type)}
                    options={(["fixed", "negotiable", "free"] as const).map((value) => ({
                      value,
                      label: t.common[value],
                    }))}
                    className="max-md:flex max-md:[&>button]:px-2"
                  />
                </FieldGroup>
                {values.price_type !== "free" && (
                  <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2">
                    <FormField
                      label={t.listingForm.price}
                      htmlFor="price"
                      optional={values.price_type === "negotiable"}
                      error={say(errors.price)}
                    >
                      <MoneyInput large id="price" {...register("price")} />
                    </FormField>
                    <FormField
                      label={t.listingForm.unit}
                      htmlFor="unit"
                      hint={t.listingForm.unitHint}
                      error={say(errors.unit)}
                      optional
                    >
                      <Input
                        id="unit"
                        maxLength={20}
                        placeholder={t.listingForm.unitPlaceholder}
                        className="min-h-[62px]"
                        {...register("unit")}
                      />
                    </FormField>
                  </div>
                )}
              </>
            )}
          </Part>

          <Part {...section(3, t.listingForm.sectionFulfillment)}>
            <FieldGroup label={t.listingForm.fulfillmentHint}>
              <div className="grid gap-3.5 sm:grid-cols-3">
                {(
                  [
                    ["pickup", t.listingForm.fulfillmentPickup, t.listingForm.fulfillmentPickupHint],
                    ["delivery", t.listingForm.fulfillmentDelivery, t.listingForm.fulfillmentDeliveryHint],
                    ["both", t.listingForm.fulfillmentBoth, t.listingForm.fulfillmentBothHint],
                  ] as const
                ).map(([value, title, hint]) => (
                  <PickCard
                    key={value}
                    name={`${radio}how`}
                    checked={values.fulfillment_type === value}
                    onChange={() => set("fulfillment_type", value)}
                    title={title}
                    hint={hint}
                  />
                ))}
              </div>
            </FieldGroup>
            {values.fulfillment_type !== "delivery" && (
              <FormField
                label={t.listingForm.pickupAddress}
                htmlFor="pickup_address"
                hint={t.listingForm.pickupAddressHint}
                error={say(errors.pickup_address)}
              >
                <span className="relative block">
                  <MapPin
                    className="pointer-events-none absolute top-1/2 left-4 size-[21px] -translate-y-1/2 text-ink2"
                    aria-hidden="true"
                  />
                  <Input id="pickup_address" maxLength={500} className="pl-12" {...register("pickup_address")} />
                </span>
              </FormField>
            )}
          </Part>

          {refused && (
            <div className="mb-5">
              <AuthAlert>{refused}</AuthAlert>
            </div>
          )}

          <div className="flex flex-wrap gap-2.5 pt-2.5 max-md:hidden">
            <Button type="submit" size="lg" loading={!!progress} loadingText={submitText}>
              {submitLabel}
            </Button>
            <ButtonLink
              size="lg"
              variant="ghost"
              href={listing ? `/listings/${listing.id}` : forShop && defaultShopId ? "/shops/dashboard" : "/listings"}
            >
              {t.common.cancel}
            </ButtonLink>
          </div>

          <div
            id="form-bar"
            className="fixed inset-x-0 bottom-0 z-41 flex gap-2.5 border-t border-line bg-surface px-4 pt-2.5 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] md:hidden"
          >
            {wizard && step > 0 && (
              <Button type="button" variant="outline" disabled={!!progress} onClick={() => show(step - 1)}>
                {t.common.back}
              </Button>
            )}
            {/* One button for both: the form decides what it means. */}
            <Button type="submit" className="flex-1" loading={!!progress} loadingText={submitText}>
              {wizard && step < LAST ? t.common.next : submitLabel}
            </Button>
          </div>
        </form>

        <ListingPreview values={values} photo={photos.photos[0]?.url} shop={shop} listing={listing} />
      </div>
    </FormProvider>
  );
}

function Part({
  n,
  title,
  hint,
  className,
  children,
}: {
  n: number;
  title: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <section
      data-step={n}
      aria-labelledby={id}
      className={cn("grid gap-6 pb-7 md:border-t md:border-line md:py-[34px] md:first-of-type:border-t-0 md:first-of-type:pt-0", className)}
    >
      <div>
        <h2 id={id} tabIndex={-1} className="t-h2 outline-none">
          {title}
        </h2>
        {hint && <p className="mt-1 text-ink2">{hint}</p>}
      </div>
      {children}
    </section>
  );
}
