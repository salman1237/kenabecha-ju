"use client";

import { useState } from "react";
import { toast } from "sonner";

import { useBulkResult } from "@/components/admin/BulkBar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/FormField";
import { NativeSelect } from "@/components/ui/native-select";
import { useLanguage } from "@/context/LanguageContext";
import { bulkSetListingCategory } from "@/lib/api/dashboard-admin";
import { categoryName } from "@/lib/categories";
import { translateApiError } from "@/lib/i18n/errors";
import type { Category, Listing } from "@/types/api";

/** Puts one listing or many into another category. */
export function CategoryChooser({
  listings,
  categories,
  onClose,
  onDone,
}: {
  listings: Listing[];
  categories: Category[];
  onClose: () => void;
  onDone: () => void;
}) {
  const { t, fmt } = useLanguage();
  const say = useBulkResult();
  const [value, setValue] = useState(listings.length === 1 ? (listings[0].category?.id ?? "") : "");
  const [busy, setBusy] = useState(false);
  const one = listings.length === 1 ? listings[0] : null;

  const save = async () => {
    setBusy(true);
    try {
      say(
        await bulkSetListingCategory(
          listings.map((l) => l.id),
          value,
        ),
      );
      onDone();
    } catch (err) {
      toast.error(translateApiError(err, t));
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.admin.changeCategory}</DialogTitle>
          <DialogDescription className="wrap-break-word">
            {one ? one.title : fmt.count(listings.length, t.counts.listings)}
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <FormField
            label={t.admin.category}
            htmlFor="new-category"
            hint={one?.custom_category ? t.admin.sellerWrote.replace("{name}", one.custom_category) : undefined}
          >
            <NativeSelect id="new-category" value={value} onChange={(e) => setValue(e.target.value)}>
              <option value="" disabled>
                {t.admin.chooseCategory}
              </option>
              {categories.map((c) => (
                <optgroup key={c.id} label={categoryName(c.name, t)}>
                  <option value={c.id}>{t.admin.allOf.replace("{name}", categoryName(c.name, t))}</option>
                  {c.children.map((child) => (
                    <option key={child.id} value={child.id}>
                      {categoryName(child.name, t)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </NativeSelect>
          </FormField>
          <DialogFooter className="mt-6">
            <Button type="submit" loading={busy} disabled={!value || (!!one && value === one.category?.id)}>
              {t.common.save}
            </Button>
            <Button variant="ghost" onClick={onClose}>
              {t.common.cancel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
