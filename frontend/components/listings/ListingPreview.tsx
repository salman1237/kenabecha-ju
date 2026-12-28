"use client";

import { useState } from "react";

import { ListingCard } from "@/components/listings/ListingCard";
import { Panel } from "@/components/ui/panel";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import type { ListingFormValues } from "@/lib/validation/listing";
import type { Listing } from "@/types/api";

/** The card of the listing, as it will look between the others. It changes while people type. */
export function ListingPreview({
  values,
  photo,
  shop,
  listing,
}: {
  values: ListingFormValues;
  photo: string | undefined;
  shop: Listing["shop"];
  listing?: Listing;
}) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [now] = useState(() => new Date().toISOString());

  const options = shop && values.hasVariants ? (values.variants ?? []) : [];
  const prices = options.map((o) => Number(o.price)).filter((n) => n > 0);
  const price = options.length ? (prices.length ? Math.min(...prices) : null) : Number(values.price) || null;
  const card: Listing = {
    ...listing,
    id: "preview",
    title: values.title.trim() || t.listingForm.previewTitle,
    description: values.description,
    price: price === null ? null : String(price),
    price_type: options.length ? "fixed" : values.price_type,
    unit: (options.length ? options.find((o) => Number(o.price) === price)?.unit : values.unit)?.trim() || null,
    // Nothing chosen yet: the card then leaves it out.
    condition: values.condition as Listing["condition"],
    status: "active",
    sort_order: 0,
    is_top: false,
    is_featured: false,
    featured_until: null,
    expires_at: null,
    view_count: 0,
    fulfillment_type: values.fulfillment_type,
    pickup_address: values.fulfillment_type === "delivery" ? null : values.pickup_address?.trim() || null,
    created_at: listing?.created_at ?? now,
    seller: listing?.seller ?? {
      id: user?.id ?? "",
      full_name: user?.full_name ?? "",
      avatar_url: null,
      phone: null,
      whatsapp_number: null, is_deleted: false,
    },
    shop,
    category: null,
    custom_category: null,
    images: photo ? [{ id: "preview", image_url: photo, sort_order: 0 }] : [],
    variants: options.map((o, i) => ({
      id: String(i),
      name: o.name,
      price: o.price,
      unit: o.unit || null,
      is_available: o.is_available,
      sort_order: i,
    })),
    tags: [],
  };

  return (
    <aside className="sticky top-24 max-lg:hidden" aria-label={t.listingForm.preview}>
      <p className="mb-3 font-semibold">{t.listingForm.preview}</p>
      <Panel as="div" className="md:p-4">
        {/* A picture of the card, not one to press. */}
        <div inert>
          <ListingCard listing={card} sizes="290px" />
        </div>
      </Panel>
      <p className="mt-3.5 text-sm text-ink2">{t.listingForm.staysUp}</p>
    </aside>
  );
}
