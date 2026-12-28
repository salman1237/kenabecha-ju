"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import Link from "next/link";

import { cn } from "@/lib/utils";

const listClass = "flex gap-1.5 overflow-x-auto border-b border-line [scrollbar-width:none]";
const tabClass =
  "relative inline-flex min-h-[52px] shrink-0 items-center justify-center gap-2 px-3.5 font-[580] whitespace-nowrap text-ink2 transition-colors hover:text-ink focus-visible:-outline-offset-3 [&_svg]:size-5 [&_svg]:shrink-0";
const lineClass =
  "after:absolute after:inset-x-2.5 after:bottom-0 after:h-1 after:animate-grow after:rounded-t-[4px] after:bg-flower";

function Tabs({ className, ...props }: TabsPrimitive.Root.Props) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("flex flex-col gap-6", className)} {...props} />;
}

function TabsList({ className, ...props }: TabsPrimitive.List.Props) {
  return <TabsPrimitive.List data-slot="tabs-list" className={cn(listClass, className)} {...props} />;
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        tabClass,
        "data-active:text-ink data-active:after:absolute data-active:after:inset-x-2.5 data-active:after:bottom-0 data-active:after:h-1 data-active:after:animate-grow data-active:after:rounded-t-[4px] data-active:after:bg-flower",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return <TabsPrimitive.Panel data-slot="tabs-content" className={cn("flex-1", className)} {...props} />;
}

/** The same look for tabs that are pages of their own. */
function TabLinks({
  label,
  items,
  className,
}: {
  label: string;
  items: { href: string; label: React.ReactNode; current: boolean }[];
  className?: string;
}) {
  return (
    <nav aria-label={label} className={cn(listClass, className)}>
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.current ? "page" : undefined}
          className={cn(tabClass, item.current && ["text-ink", lineClass])}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent, TabLinks };
