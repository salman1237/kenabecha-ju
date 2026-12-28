"use client";

import { Plus, Trash2 } from "lucide-react";
import { Controller, useFieldArray, useFormContext } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { FieldError, FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { Switch } from "@/components/ui/switch";
import { useLanguage } from "@/context/LanguageContext";
import { useFieldError } from "@/hooks/useFieldError";
import { MAX_VARIANTS, type ListingFormValues } from "@/lib/validation/listing";

/** Sizes, weights or flavours of a shop item, each with its own price. */
export function OptionRows() {
  const { t, fmt } = useLanguage();
  const say = useFieldError();
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<ListingFormValues>();
  const { fields, append, remove } = useFieldArray({ control, name: "variants" });

  return (
    <div className="grid gap-4">
      <ul className="grid gap-4">
        {fields.map((field, i) => {
          const wrong = errors.variants?.[i];
          const name = t.listingForm.variantLabel.replace("{n}", fmt.number(i + 1));
          return (
            <li key={field.id} className="grid gap-3.5 rounded-xl bg-surface p-4 md:p-[18px]">
              <div className="grid grid-cols-2 gap-x-3 gap-y-3.5 md:grid-cols-[minmax(0,1fr)_132px_132px]">
                <FormField
                  label={t.listingForm.variantName}
                  htmlFor={`variants.${i}.name`}
                  error={say(wrong?.name)}
                  className="max-md:col-span-2"
                >
                  <Input
                    id={`variants.${i}.name`}
                    maxLength={80}
                    placeholder={t.listingForm.variantNamePlaceholder}
                    {...register(`variants.${i}.name`)}
                  />
                </FormField>
                <FormField label={t.listingForm.variantPrice} htmlFor={`variants.${i}.price`} error={say(wrong?.price)}>
                  <MoneyInput id={`variants.${i}.price`} {...register(`variants.${i}.price`)} />
                </FormField>
                <FormField label={t.listingForm.unit} htmlFor={`variants.${i}.unit`} error={say(wrong?.unit)} optional>
                  <Input id={`variants.${i}.unit`} maxLength={20} {...register(`variants.${i}.unit`)} />
                </FormField>
              </div>
              <div className="flex items-center justify-between gap-3">
                <Controller
                  control={control}
                  name={`variants.${i}.is_available`}
                  render={({ field: { value, onChange } }) => (
                    <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
                      <Switch
                        checked={value}
                        onCheckedChange={onChange}
                        aria-label={`${name}: ${t.listingForm.variantAvailable}`}
                      />
                      <span aria-hidden="true">
                        {value ? t.listingForm.variantAvailable : t.listingForm.variantSoldOut}
                      </span>
                    </label>
                  )}
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label={`${t.listingForm.removeVariant}: ${name}`}
                  onClick={() => remove(i)}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      <FieldError>{say(errors.variants?.root ?? (errors.variants?.message ? errors.variants : undefined))}</FieldError>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="justify-self-start"
        disabled={fields.length >= MAX_VARIANTS}
        onClick={() => append({ name: "", price: "", unit: "", is_available: true })}
      >
        <Plus aria-hidden="true" />
        {t.listingForm.addVariant}
      </Button>
    </div>
  );
}
