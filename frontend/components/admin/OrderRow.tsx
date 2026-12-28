"use client";

import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DragHandle, SortableItem } from "@/components/ui/sortable-list";
import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

/** The list with one item moved a step up or down. */
export function moved(ids: string[], id: string, step: -1 | 1): string[] {
  const next = [...ids];
  const at = next.indexOf(id);
  [next[at], next[at + step]] = [next[at + step], next[at]];
  return next;
}

/** One line of a list that the admin puts in order: by dragging, or with the arrows from a tablet up. */
export function OrderRow({
  id,
  ids,
  name,
  onOrder,
  disabled,
  faded,
  children,
  actions,
  below,
  className,
}: {
  id: string;
  /** All ids of the list, in order. */
  ids: string[];
  name: string;
  onOrder: (ids: string[]) => void;
  disabled?: boolean;
  /** For what is switched off. */
  faded?: boolean;
  children: React.ReactNode;
  actions: React.ReactNode;
  below?: React.ReactNode;
  className?: string;
}) {
  const { t } = useLanguage();
  const at = ids.indexOf(id);
  return (
    <SortableItem id={id} disabled={disabled}>
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-1.5 rounded-[18px] bg-surface py-2 pr-2 pl-1 transition-shadow",
          className,
        )}
      >
        <DragHandle label={t.admin.drag.replace("{name}", name)} />
        <div className={cn("flex min-h-11 min-w-0 flex-[1_1_120px] items-center gap-3 transition-opacity", faded && "opacity-60")}>
          {children}
        </div>
        <div className="ml-auto flex items-center">
          <Button
            variant="ghost"
            size="icon-sm"
            className="disabled:bg-transparent disabled:opacity-35 max-md:hidden"
            aria-label={t.admin.moveUp.replace("{name}", name)}
            disabled={disabled || at === 0}
            onClick={() => onOrder(moved(ids, id, -1))}
          >
            <ArrowUp aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="disabled:bg-transparent disabled:opacity-35 max-md:hidden"
            aria-label={t.admin.moveDown.replace("{name}", name)}
            disabled={disabled || at === ids.length - 1}
            onClick={() => onOrder(moved(ids, id, 1))}
          >
            <ArrowDown aria-hidden="true" />
          </Button>
          {actions}
        </div>
      </div>
      {below}
    </SortableItem>
  );
}

/** Edit, hide and delete, the same three on every line. */
export function RowActions({
  name,
  active,
  disabled,
  onEdit,
  onToggle,
  onDelete,
}: {
  name: string;
  active: boolean;
  disabled?: boolean;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const { t } = useLanguage();
  return (
    <>
      <Button variant="ghost" size="icon-sm" aria-label={t.admin.editName.replace("{name}", name)} onClick={onEdit}>
        <Pencil aria-hidden="true" />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={disabled}
        aria-label={(active ? t.admin.hide : t.admin.show).replace("{name}", name)}
        onClick={onToggle}
      >
        {active ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
      </Button>
      <Button variant="ghost" size="icon-sm" aria-label={t.admin.deleteName.replace("{name}", name)} onClick={onDelete}>
        <Trash2 aria-hidden="true" />
      </Button>
    </>
  );
}
