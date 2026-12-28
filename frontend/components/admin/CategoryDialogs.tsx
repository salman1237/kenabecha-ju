"use client";

import { useState } from "react";
import { toast } from "sonner";

import { CATEGORY_EMOJI, categoryDrawing, type CategoryDrawing, CategoryIcon } from "@/components/categories/CategoryIcon";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FieldGroup, FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useLanguage } from "@/context/LanguageContext";
import { createCategory, deleteCategory, updateCategory } from "@/lib/api/adminCategories";
import { categoryName } from "@/lib/categories";
import { translateApiError } from "@/lib/i18n/errors";
import type { AdminCategory } from "@/types/api";

const DRAWINGS = Object.keys(CATEGORY_EMOJI) as CategoryDrawing[];

export function CategoryEditor({
  category,
  all,
  parentId: under,
  onClose,
  onSaved,
}: {
  /** Absent for a new one. */
  category?: AdminCategory;
  all: AdminCategory[];
  parentId: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useLanguage();
  const [name, setName] = useState(category?.name ?? "");
  const [slug, setSlug] = useState(category?.slug ?? "");
  const [parentId, setParentId] = useState(category?.parent_id ?? under ?? "");
  const before = category && categoryDrawing(category.icon, category.slug);
  const [drawing, setDrawing] = useState<CategoryDrawing>(before ?? "other");
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);

  // Only one level deep: one that has subcategories cannot become a subcategory. The server refuses it too.
  const isParent = all.some((c) => c.parent_id === category?.id);

  const save = async () => {
    setTried(true);
    if (!name.trim()) return;
    setBusy(true);
    try {
      const payload = { name: name.trim(), parent_id: parentId || null };
      if (category)
        await updateCategory(category.id, {
          ...payload,
          // An emoji of the database that means the same drawing stays as it is.
          ...(drawing !== before && { icon: CATEGORY_EMOJI[drawing][0] }),
          ...(slug.trim() && slug.trim() !== category.slug && { slug: slug.trim() }),
        });
      else await createCategory({ ...payload, icon: CATEGORY_EMOJI[drawing][0] });
      toast.success(category ? t.admin.categorySaved : t.admin.categoryAdded);
      onSaved();
    } catch (err) {
      toast.error(translateApiError(err, t));
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="wrap-break-word">
            {category ? t.admin.editName.replace("{name}", categoryName(category.name, t)) : t.admin.newCategory}
          </DialogTitle>
          <DialogDescription>{t.admin.categoryLead}</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="grid gap-[18px]"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <FormField
            label={t.admin.name}
            htmlFor="category-name"
            hint={t.admin.categoryNameHint}
            error={tried && !name.trim() ? t.admin.nameNeeded : undefined}
          >
            <Input id="category-name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
          </FormField>
          <FieldGroup label={t.admin.picture}>
            <div className="flex flex-wrap gap-2">
              {DRAWINGS.map((key, i) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={key === drawing}
                  aria-label={t.admin.pictureN.replace("{n}", String(i + 1))}
                  onClick={() => setDrawing(key)}
                  className="grid size-14 place-items-center rounded-xl shadow-[inset_0_0_0_1.5px_var(--line)] transition-shadow hover:shadow-[inset_0_0_0_1.5px_var(--ctl)] aria-pressed:shadow-[inset_0_0_0_2.5px_var(--ink)]"
                >
                  <CategoryIcon drawing={key} className="size-10" />
                </button>
              ))}
            </div>
          </FieldGroup>
          <FormField label={t.admin.sitsUnder} htmlFor="category-parent" hint={isParent ? t.admin.staysOnTop : undefined}>
            <NativeSelect
              id="category-parent"
              value={parentId}
              disabled={isParent}
              onChange={(e) => setParentId(e.target.value)}
            >
              <option value="">{t.admin.topLevel}</option>
              {all
                .filter((c) => !c.parent_id && c.id !== category?.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {categoryName(c.name, t)}
                  </option>
                ))}
            </NativeSelect>
          </FormField>
          {category && (
            <FormField label={t.admin.webAddress} htmlFor="category-slug" hint={t.admin.webAddressHint}>
              <Input id="category-slug" maxLength={120} value={slug} onChange={(e) => setSlug(e.target.value)} />
            </FormField>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t.common.cancel}
            </Button>
            <Button type="submit" loading={busy}>
              {category ? t.common.save : t.admin.addCategory}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Its listings have to go somewhere. Hiding is offered next to it: that can be taken back. */
export function CategoryDelete({
  category,
  all,
  onClose,
  onDeleted,
  onHide,
}: {
  category: AdminCategory;
  all: AdminCategory[];
  onClose: () => void;
  onDeleted: () => void;
  onHide: () => void;
}) {
  const { t, fmt } = useLanguage();
  const others = all.filter((c) => c.id !== category.id);
  const isParent = all.some((c) => c.parent_id === category.id);
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const full = category.listing_count > 0;
  const name = categoryName(category.name, t);

  const confirm = async () => {
    setBusy(true);
    try {
      await deleteCategory(category.id, to || undefined);
      const target = others.find((c) => c.id === to);
      toast.success(
        target
          ? t.admin.deletedMoved.replace("{name}", name).replace("{to}", categoryName(target.name, t))
          : t.admin.deleted.replace("{name}", name),
      );
      onDeleted();
    } catch (err) {
      toast.error(translateApiError(err, t));
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="wrap-break-word">{t.admin.deleteQuestion.replace("{title}", name)}</DialogTitle>
          <DialogDescription>
            {isParent
              ? t.admin.hasSubcategories
              : full
                ? fmt.count(category.listing_count, t.admin.listingsInIt)
                : t.admin.categoryEmpty}
          </DialogDescription>
        </DialogHeader>
        {full && !isParent && (
          <FormField label={t.admin.moveTo} htmlFor="move-to">
            <NativeSelect id="move-to" value={to} onChange={(e) => setTo(e.target.value)}>
              <option value="">{t.admin.choose}</option>
              {others.map((c) => {
                const parent = others.find((p) => p.id === c.parent_id);
                return (
                  <option key={c.id} value={c.id}>
                    {parent ? `${categoryName(parent.name, t)}: ` : ""}
                    {categoryName(c.name, t)}
                  </option>
                );
              })}
            </NativeSelect>
          </FormField>
        )}
        <DialogFooter className="flex-wrap">
          <Button variant="ghost" onClick={onClose}>
            {t.common.cancel}
          </Button>
          {category.is_active && (
            <Button variant="outline" onClick={onHide}>
              {t.admin.hideInstead}
            </Button>
          )}
          {!isParent && (
            <Button variant="destructive" loading={busy} disabled={full && !to} onClick={confirm}>
              {full ? t.admin.moveAndDelete : t.common.delete}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
