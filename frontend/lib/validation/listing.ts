import { z } from "zod";

// A message is a key of `fieldErrors` in the texts (see `useFieldError`).

const variantSchema = z.object({
  name: z.string().trim().min(1, "optionName").max(80, "tooLong"),
  price: z.string().regex(/\d/, "optionPrice"),
  unit: z.string().max(20, "tooLong").optional(),
  is_available: z.boolean(),
});

export const MAX_VARIANTS = 20;

/** These rules look at two fields. Without this they wait until every single field is right, so people would hear
 *  of a missing price only after they have fixed the title. */
const always = () => true;

export const listingSchema = z
  .object({
    title: z.string().trim().min(3, "title").max(200, "tooLong"),
    description: z.string().trim().min(1, "description"),
    price_type: z.enum(["fixed", "negotiable", "free"]),
    price: z.string().optional(),
    unit: z.string().max(20, "tooLong").optional(),
    // Shop listings only — see ListingForm's isShopListing guard.
    hasVariants: z.boolean().optional(),
    variants: z.array(variantSchema).max(MAX_VARIANTS).optional(),
    // Shop listings have none.
    condition: z.enum(["new", "used_like_new", "used_good", "used_fair"]).optional(),
    shop_id: z.string().optional(),
    // Required here, but still nullable on the API: existing listings predate
    // the taxonomy and legitimately have no category. Uncategorised new
    // listings would be unreachable from the category browse and would keep
    // every sidebar count at zero, so the form insists on one.
    category_id: z.string().min(1, "category"),
    // Only for the card "Other". It may stay empty when the site has a category of that name.
    custom_category: z.string().max(100, "tooLong").optional(),
    fulfillment_type: z.enum(["pickup", "delivery", "both"]),
    pickup_address: z.string().max(500, "tooLong").optional(),
  })
  .refine((data) => data.hasVariants || data.price_type !== "fixed" || Number(data.price) > 0, {
    message: "price",
    path: ["price"],
    when: always,
  })
  .refine((data) => !data.hasVariants || !!data.variants?.length, {
    message: "options",
    path: ["variants"],
    when: always,
  })
  .refine((data) => !!data.shop_id || !!data.condition, {
    message: "condition",
    path: ["condition"],
    when: always,
  })
  .refine((data) => data.fulfillment_type === "delivery" || !!data.pickup_address?.trim(), {
    message: "pickup",
    path: ["pickup_address"],
    when: always,
  });

export type ListingFormValues = z.infer<typeof listingSchema>;
