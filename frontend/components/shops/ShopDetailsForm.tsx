"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { AuthAlert } from "@/components/auth/AuthAlert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/context/LanguageContext";
import { useFieldError } from "@/hooks/useFieldError";
import { getCategories } from "@/lib/api/categories";
import type { ShopPayload } from "@/lib/api/shops";
import { categoryName } from "@/lib/categories";
import { translateApiError } from "@/lib/i18n/errors";
import { type ShopFormValues, shopSchema } from "@/lib/validation/shop";
import type { Category, Shop } from "@/types/api";

/** Never the name of a category, so the two cannot meet. */
const OTHER = "*other";

/** Name, category and words of a shop, for a new one and for one that is open. */
export function ShopDetailsForm({
  shop,
  submit,
  onName,
  onSave,
}: {
  shop?: Shop;
  submit: string;
  onName?: (name: string) => void;
  onSave: (payload: ShopPayload) => Promise<void>;
}) {
  const { t } = useLanguage();
  const say = useFieldError();
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [refused, setRefused] = useState<string | null>(null);

  useEffect(() => {
    // Without the list there is still "Something else", so the form works.
    getCategories().then(setCategories, () => setCategories([]));
  }, []);

  const names = categories?.flatMap((c) => [c.name, ...c.children.map((child) => child.name)]);
  // A shop keeps the name of its category, not its id. Older ones have words of their own.
  const known = shop?.shop_type && names?.find((n) => n.toLowerCase() === shop.shop_type!.trim().toLowerCase());
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ShopFormValues>({
    resolver: zodResolver(shopSchema),
    values: {
      shop_name: shop?.shop_name ?? "",
      description: shop?.description ?? "",
      shop_type: known || (shop?.shop_type ? OTHER : ""),
      custom_shop_type: known ? "" : (shop?.shop_type ?? ""),
    },
    resetOptions: { keepDirtyValues: true },
  });
  const type = useWatch({ control, name: "shop_type" });

  const save = async (values: ShopFormValues) => {
    setRefused(null);
    try {
      await onSave({
        shop_name: values.shop_name,
        description: values.description.trim() || null,
        shop_type: (values.shop_type === OTHER ? values.custom_shop_type.trim() : values.shop_type) || null,
      });
    } catch (err) {
      setRefused(translateApiError(err, t));
    }
  };

  return (
    <form onSubmit={handleSubmit(save)} noValidate className="grid gap-5">
      <div className="grid gap-5 md:grid-cols-2 md:gap-4">
        <FormField
          label={t.shops.shopName}
          htmlFor="shop_name"
          error={say(errors.shop_name)}
          hint={shop && t.shops.nameHint}
        >
          <Input
            id="shop_name"
            maxLength={150}
            {...register("shop_name", { onChange: (e) => onName?.(e.target.value) })}
          />
        </FormField>
        <FormField label={t.shops.category} htmlFor="shop_type" optional>
          <NativeSelect id="shop_type" disabled={!categories} {...register("shop_type")}>
            <option value="">{t.shops.noCategory}</option>
            {categories?.map((c) => (
              <optgroup key={c.id} label={categoryName(c.name, t)}>
                <option value={c.name}>{categoryName(c.name, t)}</option>
                {c.children.map((child) => (
                  <option key={child.id} value={child.name}>
                    {categoryName(child.name, t)}
                  </option>
                ))}
              </optgroup>
            ))}
            <option value={OTHER}>{t.shops.ownCategory}</option>
          </NativeSelect>
        </FormField>
      </div>
      {type === OTHER && (
        <FormField
          label={t.shops.ownCategoryLabel}
          htmlFor="custom_shop_type"
          error={say(errors.custom_shop_type)}
          className="animate-rise"
        >
          <Input id="custom_shop_type" maxLength={100} {...register("custom_shop_type")} />
        </FormField>
      )}
      <FormField label={t.shops.about} htmlFor="shop_description" optional error={say(errors.description)}>
        <Textarea id="shop_description" rows={4} maxLength={2000} {...register("description")} />
      </FormField>
      <AuthAlert>{refused}</AuthAlert>
      <div>
        <Button type="submit" loading={isSubmitting} disabled={!!shop && !isDirty} className="max-md:w-full">
          {submit}
        </Button>
      </div>
    </form>
  );
}
