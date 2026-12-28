"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DraggableAttributes,
  type DraggableSyntheticListeners,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { createContext, useContext, type ReactNode } from "react";

import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

/** Dragging is a second way to reorder. The arrow buttons next to it stay: they are the way for the keyboard. */
export function SortableList({
  ids,
  onReorder,
  disabled,
  strategy = "vertical",
  as: Tag = "ul",
  className,
  children,
}: {
  /** Every item's id, in current order — same full-list contract every
   *  reorder endpoint here already demands. */
  ids: string[];
  onReorder: (nextIds: string[]) => void;
  disabled?: boolean;
  strategy?: "vertical" | "grid";
  /** The wrapping element — `<ul>` by default so list semantics survive the
   *  swap from a plain `<ul>`; `"div"` for a nested reorder group (e.g. one
   *  category's children within the top-level list) that shouldn't itself
   *  count as a second list. */
  as?: "ul" | "div";
  className?: string;
  children: ReactNode;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = ids.indexOf(String(active.id));
    const newIndex = ids.indexOf(String(over.id));
    if (oldIndex === -1 || newIndex === -1) return;
    onReorder(arrayMove(ids, oldIndex, newIndex));
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext
        items={ids}
        strategy={strategy === "grid" ? rectSortingStrategy : verticalListSortingStrategy}
        disabled={disabled}
      >
        <Tag className={className}>{children}</Tag>
      </SortableContext>
    </DndContext>
  );
}

const SortableItemContext = createContext<{
  attributes: DraggableAttributes;
  listeners: DraggableSyntheticListeners;
  setActivatorNodeRef: (node: HTMLElement | null) => void;
  isDragging: boolean;
} | null>(null);

/** Wraps one row/tile. Renders as `<li>` by default since every reorderable
 *  list in this app is a `<ul>` — pass `as="div"` for the photo grid, which
 *  is one too, but keep that as the one override rather than defaulting to
 *  the less common case. */
export function SortableItem({
  id,
  as: Tag = "li",
  disabled,
  className,
  children,
}: {
  id: string;
  as?: "li" | "div" | "section";
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id, disabled });

  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <SortableItemContext.Provider value={{ attributes, listeners, setActivatorNodeRef, isDragging }}>
      <Tag
        ref={setNodeRef}
        style={style}
        className={cn(isDragging && "relative z-10 rounded-2xl shadow-float", className)}
      >
        {children}
      </Tag>
    </SortableItemContext.Provider>
  );
}

/** The part you drag by. The rest of the row stays free for links and buttons. */
export function DragHandle({ className, label }: { className?: string; label?: string }) {
  const { t } = useLanguage();
  const ctx = useContext(SortableItemContext);
  const { attributes, listeners, setActivatorNodeRef, isDragging } = ctx ?? {};
  if (!ctx) return null;
  return (
    <button
      type="button"
      ref={setActivatorNodeRef}
      {...attributes}
      {...listeners}
      aria-label={label ?? t.common.dragToReorder}
      className={cn(
        "grid size-11 shrink-0 touch-none place-items-center rounded-md text-ink2 transition-colors hover:bg-sunk hover:text-ink",
        isDragging ? "cursor-grabbing!" : "cursor-grab!",
        className
      )}
    >
      <GripVertical className="size-5" aria-hidden="true" />
    </button>
  );
}
