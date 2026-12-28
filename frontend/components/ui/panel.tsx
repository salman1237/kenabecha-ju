import { cn } from "@/lib/utils";

/** A white card on the grey page. */
export function Panel({
  as: Tag = "section",
  className,
  ...props
}: React.HTMLAttributes<HTMLElement> & { as?: "section" | "div" | "article" | "aside" }) {
  return <Tag className={cn("rounded-[20px] bg-surface px-[18px] py-5 md:rounded-3xl md:p-7", className)} {...props} />;
}

/** The heading of a part of a page, with a line of text and a link on the right. */
export function SectionHeading({
  title,
  description,
  action,
  as: Tag = "h2",
  large = false,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  as?: "h1" | "h2" | "h3";
  /** For the home page, where every part has the size of a page heading. */
  large?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2", className)}>
      <div className="min-w-0">
        <Tag className={large || Tag === "h1" ? "t-h1" : "t-h2"}>{title}</Tag>
        {description && <p className="mt-1.5 text-ink2">{description}</p>}
      </div>
      {action}
    </div>
  );
}
