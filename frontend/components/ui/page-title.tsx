import { ArrowLeft } from "lucide-react";
import Link from "next/link";

/** The heading of a page in an account or in the admin panel, with its main button and the way back. */
export function PageTitle({
  children,
  lead,
  back,
  action,
}: {
  children: React.ReactNode;
  lead?: React.ReactNode;
  back?: { href: string; label: string };
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-7">
      {back && (
        <Link
          href={back.href}
          className="group/back mb-1 inline-flex min-h-11 items-center gap-2 font-semibold text-ink2 hover:text-ink"
        >
          <ArrowLeft
            className="-mt-0.5 size-[19px] transition-transform duration-200 ease-snap group-hover/back:-translate-x-1"
            aria-hidden="true"
          />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3.5">
        <div className="min-w-0">
          <h1 className="t-h1 wrap-break-word">{children}</h1>
          {lead && <p className="mt-1.5 text-ink2">{lead}</p>}
        </div>
        {action}
      </div>
    </div>
  );
}
