"use client";

import { ChevronDown, Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { CategoryDelete, CategoryEditor } from "@/components/admin/CategoryDialogs";
import { OrderRow, RowActions } from "@/components/admin/OrderRow";
import { CategoryIcon } from "@/components/categories/CategoryIcon";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageTitle } from "@/components/ui/page-title";
import { Skeleton } from "@/components/ui/skeleton";
import { SortableList } from "@/components/ui/sortable-list";
import { useLanguage } from "@/context/LanguageContext";
import { listAdminCategories, reorderCategories, updateCategory } from "@/lib/api/adminCategories";
import { categoryName } from "@/lib/categories";
import { translateApiError } from "@/lib/i18n/errors";
import { cn } from "@/lib/utils";
import type { AdminCategory } from "@/types/api";

export function CategoriesAdmin() {
  const { t, fmt } = useLanguage();
  const [categories, setCategories] = useState<AdminCategory[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ category?: AdminCategory; parentId: string | null } | null>(null);
  const [deleting, setDeleting] = useState<AdminCategory | null>(null);

  const load = useCallback(() => {
    listAdminCategories().then(
      (rows) => {
        setCategories(rows.sort((a, b) => a.sort_order - b.sort_order));
        setFailed(false);
      },
      () => setFailed(true),
    );
  }, []);
  useEffect(load, [load]);

  const childrenOf = (parentId: string | null) => (categories ?? []).filter((c) => c.parent_id === parentId);

  const order = async (parentId: string | null, ids: string[]) => {
    // Shown at once. The server's answer, or its refusal, corrects it.
    setCategories((rows) =>
      rows
        ? rows
            .map((c) => (c.parent_id === parentId ? { ...c, sort_order: ids.indexOf(c.id) } : c))
            .sort((a, b) => a.sort_order - b.sort_order)
        : rows,
    );
    setBusy(true);
    try {
      await reorderCategories(parentId, ids);
    } catch (err) {
      toast.error(translateApiError(err, t));
      load();
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (category: AdminCategory) => {
    setBusy(true);
    try {
      const next = await updateCategory(category.id, { is_active: !category.is_active });
      setCategories((rows) => rows && rows.map((c) => (c.id === next.id ? next : c)));
      toast.success(
        (next.is_active ? t.admin.shownAgain : t.admin.nowHidden).replace("{name}", categoryName(next.name, t)),
      );
    } catch (err) {
      toast.error(translateApiError(err, t));
    } finally {
      setBusy(false);
    }
  };

  const actions = (category: AdminCategory) => (
    <RowActions
      name={categoryName(category.name, t)}
      active={category.is_active}
      disabled={busy}
      onEdit={() => setEditing({ category, parentId: category.parent_id })}
      onToggle={() => toggle(category)}
      onDelete={() => setDeleting(category)}
    />
  );

  const parents = childrenOf(null);
  return (
    <>
      <PageTitle
        lead={t.admin.categoriesLead}
        action={
          <Button onClick={() => setEditing({ parentId: null })}>
            <Plus aria-hidden="true" />
            {t.admin.addCategory}
          </Button>
        }
      >
        {t.admin.categories}
      </PageTitle>
      {!categories ? (
        failed ? (
          <ErrorState onRetry={load} />
        ) : (
          <div className="grid max-w-[860px] gap-2" aria-busy="true" aria-label={t.common.loading}>
            {Array.from({ length: 7 }, (_, i) => (
              <Skeleton key={i} className="h-[62px] rounded-[18px]" />
            ))}
          </div>
        )
      ) : !parents.length ? (
        <p className="rounded-[20px] bg-surface px-5 py-8 text-ink2">{t.admin.nothingYet}</p>
      ) : (
        <SortableList
          ids={parents.map((c) => c.id)}
          onReorder={(ids) => order(null, ids)}
          disabled={busy}
          className="grid max-w-[860px] gap-2"
        >
          {parents.map((parent) => {
            const children = childrenOf(parent.id);
            const isOpen = open === parent.id;
            return (
              <OrderRow
                key={parent.id}
                id={parent.id}
                ids={parents.map((c) => c.id)}
                name={categoryName(parent.name, t)}
                onOrder={(ids) => order(null, ids)}
                disabled={busy}
                faded={!parent.is_active}
                actions={actions(parent)}
                below={
                  isOpen && (
                    <div className="mt-1.5 mb-3 ml-4 animate-rise md:ml-10">
                      {children.length > 0 && (
                        <SortableList
                          ids={children.map((c) => c.id)}
                          onReorder={(ids) => order(parent.id, ids)}
                          disabled={busy}
                          className="grid gap-1.5"
                        >
                          {children.map((child) => (
                            <OrderRow
                              key={child.id}
                              id={child.id}
                              ids={children.map((c) => c.id)}
                              name={categoryName(child.name, t)}
                              onOrder={(ids) => order(parent.id, ids)}
                              disabled={busy}
                              // One below a hidden category cannot be browsed either.
                              faded={!child.is_active || !parent.is_active}
                              actions={actions(child)}
                              className="py-0.5"
                            >
                              <span className="min-w-0">
                                <span className="font-[560] wrap-break-word">{categoryName(child.name, t)}</span>{" "}
                                <span className="text-sm text-ink2">
                                  {fmt.count(child.listing_count, t.counts.listings)}
                                  {!child.is_active
                                    ? `, ${t.admin.hidden}`
                                    : !parent.is_active
                                      ? `, ${t.admin.hiddenWithParent}`
                                      : ""}
                                </span>
                              </span>
                            </OrderRow>
                          ))}
                        </SortableList>
                      )}
                      <Button variant="ghost" size="sm" className="mt-1" onClick={() => setEditing({ parentId: parent.id })}>
                        <Plus aria-hidden="true" />
                        {t.admin.addSubcategory}
                      </Button>
                    </div>
                  )
                }
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : parent.id)}
                  className="flex min-h-11 w-full min-w-0 items-center gap-3 text-left"
                >
                  <CategoryIcon icon={parent.icon} slug={parent.slug} className="size-10" />
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5">
                      <b className="leading-snug font-semibold wrap-break-word">{categoryName(parent.name, t)}</b>
                      <ChevronDown
                        className={cn("size-[18px] shrink-0 text-ink2 transition-transform duration-200", isOpen && "rotate-180")}
                        aria-hidden="true"
                      />
                    </span>
                    <span className="block text-sm text-ink2">
                      {!parent.is_active && `${t.admin.hidden}, `}
                      {fmt.count(parent.listing_count, t.counts.listings)}, {fmt.count(children.length, t.admin.subcategories)}
                    </span>
                  </span>
                </button>
              </OrderRow>
            );
          })}
        </SortableList>
      )}

      {editing && (
        <CategoryEditor
          category={editing.category}
          parentId={editing.parentId}
          all={categories ?? []}
          onClose={() => setEditing(null)}
          onSaved={() => {
            // Shows where the new or moved one went.
            if (editing.parentId) setOpen(editing.parentId);
            setEditing(null);
            load();
          }}
        />
      )}
      {deleting && (
        <CategoryDelete
          category={deleting}
          all={categories ?? []}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setDeleting(null);
            load();
          }}
          onHide={() => {
            toggle(deleting);
            setDeleting(null);
          }}
        />
      )}
    </>
  );
}
