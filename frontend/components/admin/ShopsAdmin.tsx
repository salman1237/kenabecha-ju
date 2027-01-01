"use client";

import { CircleCheck, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { BulkButtons, useBulkResult } from "@/components/admin/BulkBar";
import { type Column, DataTable } from "@/components/admin/DataTable";
import { RemoveDialog, RestoreButton } from "@/components/admin/RemoveDialog";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Status } from "@/components/ui/status";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useLanguage } from "@/context/LanguageContext";
import { useAddress } from "@/hooks/useAddress";
import { useAdminList } from "@/hooks/useAdminList";
import { type Ask, listAdminShops, listShopTypes, removeAdminShop, restoreAdminShop } from "@/lib/api/admin";
import { bulkRemoveShops } from "@/lib/api/dashboard-admin";
import type { Shop } from "@/types/api";

export function ShopsAdmin() {
  const { t, fmt } = useLanguage();
  const { put, params, pick } = useAddress();
  const type = params.get("type") ?? "";
  const goods = pick("goods", ["none"]);
  const [types, setTypes] = useState<string[]>([]);
  const list = useAdminList<Shop>(useCallback((ask: Ask) => listAdminShops(ask, { shop_type: type, empty: goods === "none" }), [type, goods]));
  const say = useBulkResult();
  const [removing, setRemoving] = useState<{ shops: Shop[]; clear?: () => void } | null>(null);
  const [asking, setAsking] = useState(false);
  const remove = (shops: Shop[], clear?: () => void) => {
    setRemoving({ shops, clear });
    setAsking(true);
  };
  useEffect(() => {
    listShopTypes().then(setTypes, () => {});
  }, []);

  const columns = useMemo<Column<Shop>[]>(
    () => [
      {
        key: "name",
        sorts: true,
        header: t.admin.shop,
        value: (s) => s.shop_name,
        className: "lg:w-[34%]",
        cell: (s) => {
          const name = (
            <>
              <UserAvatar shop name={s.shop_name} avatarUrl={s.logo_url} className="size-12" />
              <span className="min-w-0 font-semibold wrap-break-word underline-offset-4 group-hover/row:underline">
                {s.shop_name}
              </span>
            </>
          );
          // The page of a removed shop is gone.
          return s.is_active ? (
            <Link href={`/shops/${s.slug}`} className="group/row flex min-w-0 items-center gap-3">
              {name}
            </Link>
          ) : (
            <span className="flex min-w-0 items-center gap-3">{name}</span>
          );
        },
      },
      {
        key: "type",
        sorts: true,
        header: t.admin.category,
        value: (s) => s.shop_type ?? "",
        cell: (s) => s.shop_type ?? <span className="text-ink2">{t.admin.none}</span>,
      },
      {
        key: "listings",
        sorts: true,
        header: t.admin.listings,
        value: (s) => s.listing_count,
        right: true,
        cell: (s) => fmt.number(s.listing_count),
      },
      { key: "opened", sorts: true, header: t.admin.opened, value: (s) => s.created_at, cell: (s) => fmt.date(s.created_at) },
      {
        key: "status",
        sorts: true,
        header: t.dashboard.status,
        value: (s) => (s.is_active ? t.admin.open : t.statuses.removed),
        cell: (s) =>
          s.is_active ? (
            <Status tone="ok" icon={CircleCheck}>
              {t.admin.open}
            </Status>
          ) : (
            <Status tone="no" icon={Trash2}>
              {t.statuses.removed}
            </Status>
          ),
      },
    ],
    [t, fmt],
  );

  return (
    <>
      <DataTable
        {...list}
        title={t.admin.shops}
        onRetry={list.load}
        onMore={list.more}
        columns={columns}
        nameOf={(s) => s.shop_name}
        searchLabel={t.admin.searchShops}
        filter={{
          on: !!type || !!goods,
          node: (
            <>
              <NativeSelect
                aria-label={t.admin.category}
                value={type}
                onChange={(e) => put({ type: e.target.value })}
                wrapperClassName="flex-[0_1_210px]"
              >
                <option value="">{t.admin.anyCategory}</option>
                {types.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </NativeSelect>
              <NativeSelect
                aria-label={t.admin.listings}
                value={goods}
                onChange={(e) => put({ goods: e.target.value })}
                wrapperClassName="flex-[0_1_210px]"
              >
                <option value="">{t.admin.now.anyGoods}</option>
                <option value="none">{t.admin.now.noGoods}</option>
              </NativeSelect>
            </>
          ),
        }}
        exportName="shops"
        selection={(chosen, clear) => (
          <BulkButtons
            ids={chosen.map((s) => s.id)}
            clear={clear}
            onDone={list.load}
            actions={[
              {
                label: t.admin.remove,
                icon: Trash2,
                onClick: () => remove(chosen, clear),
              },
            ]}
          />
        )}
        actions={(s) =>
          s.is_active ? (
            <Button variant="outline" size="sm" onClick={() => remove([s])}>
              {t.admin.remove}
            </Button>
          ) : (
            s.can_restore && <RestoreButton name={s.shop_name} onConfirm={async () => list.patch(await restoreAdminShop(s.id))} />
          )
        }
      />
      {removing && (
        <RemoveDialog
          open={asking}
          onOpenChange={setAsking}
          title={
            removing.shops.length === 1
              ? t.admin.removeQuestion.replace("{title}", removing.shops[0].shop_name)
              : fmt.count(removing.shops.length, t.admin.removeShops)
          }
          body={t.admin.removeShopBody}
          onRemove={async (why) => {
            if (!removing.clear) return list.patch(await removeAdminShop(removing.shops[0].id, why));
            say(await bulkRemoveShops(removing.shops.map((s) => s.id), why));
            removing.clear();
            list.load();
          }}
        />
      )}
    </>
  );
}
