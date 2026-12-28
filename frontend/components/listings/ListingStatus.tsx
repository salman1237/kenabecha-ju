"use client";

import {
  CircleCheck,
  Clock,
  Handshake,
  Package,
  PackageOpen,
  Pause,
  RotateCcw,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Panel } from "@/components/ui/panel";
import { Status, type Tone } from "@/components/ui/status";
import { useLanguage } from "@/context/LanguageContext";
import {
  deleteListing,
  markAvailable,
  markOutOfStock,
  markSold,
  pauseListing,
  relistListing,
} from "@/lib/api/listings";
import { translateApiError } from "@/lib/i18n/errors";
import type { Listing, ListingStatus as State } from "@/types/api";

const LOOKS: Record<State, [Tone, LucideIcon]> = {
  active: ["ok", CircleCheck],
  sold: ["info", Handshake],
  out_of_stock: ["warn", PackageOpen],
  paused: ["off", Pause],
  expired: ["no", Clock],
  removed: ["no", Trash2],
};

/** The state of a listing, for its seller and for staff. */
export function ListingStatus({ status, className }: { status: State; className?: string }) {
  const { t } = useLanguage();
  const [tone, icon] = LOOKS[status];
  return (
    <Status tone={tone} icon={icon} className={className}>
      {t.statuses[status]}
    </Status>
  );
}

type Move = {
  key: "markSold" | "markOutOfStock" | "pauseListing" | "markAvailable" | "relist";
  icon: LucideIcon;
  from: State[];
  run: (id: string) => Promise<Listing>;
};
/** What can be done from each state. The server refuses everything else. */
const MOVES: Move[] = [
  { key: "markSold", icon: Handshake, from: ["active"], run: markSold },
  { key: "markOutOfStock", icon: PackageOpen, from: ["active"], run: markOutOfStock },
  { key: "pauseListing", icon: Pause, from: ["active"], run: pauseListing },
  { key: "markAvailable", icon: Package, from: ["out_of_stock"], run: markAvailable },
  { key: "relist", icon: RotateCcw, from: ["sold", "paused"], run: relistListing },
];

/** The ways to change the state of a listing, and one of them at a time. */
export function useListingMoves(listing: Listing, onChange: (listing: Listing) => void) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState<Move["key"] | null>(null);

  const go = async (key: Move["key"], work: (id: string) => Promise<Listing>) => {
    setBusy(key);
    try {
      const next = await work(listing.id);
      onChange(next);
      toast.success(t.listing.statusChanged.replace("{status}", t.statuses[next.status]));
    } catch (err) {
      toast.error(translateApiError(err, t));
    } finally {
      setBusy(null);
    }
  };
  return {
    busy,
    moves: MOVES.filter((move) => move.from.includes(listing.status)).map(({ key, icon, run }) => ({
      key,
      icon,
      label: t.listing[key],
      go: () => go(key, run),
    })),
  };
}

/** Takes a listing down for a while, or puts it back. Each button works at once: none of this is part of the form. */
export function StatusPanel({
  listing,
  onChange,
  className,
}: {
  listing: Listing;
  onChange: (listing: Listing) => void;
  className?: string;
}) {
  const { t } = useLanguage();
  const { busy, moves } = useListingMoves(listing, onChange);
  const { status } = listing;

  return (
    <Panel className={className}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="t-h3">{t.listingForm.sectionStatus}</h2>
          <p className="text-ink2">{t.listingForm.sectionStatusHint}</p>
        </div>
        <ListingStatus status={status} />
      </div>
      <div className="mt-[18px] flex flex-wrap gap-2 empty:hidden">
        {moves.map(({ key, icon: Icon, label, go }) => (
          <Button
            key={key}
            size="sm"
            variant="outline"
            disabled={!!busy}
            loading={busy === key}
            onClick={go}
          >
            {busy !== key && <Icon aria-hidden="true" />}
            {label}
          </Button>
        ))}
      </div>
    </Panel>
  );
}

/** Asks once more, then deletes the listing. */
export function DeleteListing({
  listing,
  onDeleted,
  ...button
}: { listing: Pick<Listing, "id">; onDeleted?: () => void } & Pick<
  React.ComponentProps<typeof Button>,
  "size" | "className"
>) {
  const { t } = useLanguage();
  const router = useRouter();
  return (
    <ConfirmButton
      title={t.listing.deleteTitle}
      body={t.listingForm.deleteHint}
      action={t.listing.deleteListing}
      onConfirm={async () => {
        await deleteListing(listing.id);
        if (onDeleted) onDeleted();
        else router.push("/dashboard/listings");
      }}
      {...button}
    >
      <Trash2 aria-hidden="true" />
      {t.common.delete}
    </ConfirmButton>
  );
}
