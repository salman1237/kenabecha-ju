import { z } from "zod";

/** The messages name a text in `fieldErrors`, so that they come out in the reader's language. */
export const shopSchema = z.object({
  shop_name: z.string().trim().min(2, "shopName").max(150, "tooLong"),
  description: z.string().max(2000, "tooLong"),
  /** The name of a category, "" for none, or OTHER for words of their own. */
  shop_type: z.string(),
  custom_shop_type: z.string().max(100, "tooLong"),
});

export type ShopFormValues = z.infer<typeof shopSchema>;
